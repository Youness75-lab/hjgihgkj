import type Database from "better-sqlite3";
import type { Lead, LeadActivity, Notification, Profile, Task } from "@/domain/types";
import { ACTIVE_STATUSES } from "@/domain/constants";
import { todayStr } from "./tasks";

export interface LeadWithOwner extends Lead {
  owner_name: string | null;
  city: string | null;
  property_type: string | null;
}

const LEAD_SELECT = `
  SELECT l.*, p.full_name AS owner_name, d.city AS city, d.property_type AS property_type
  FROM leads l
  LEFT JOIN profiles p ON p.id = l.assigned_to
  LEFT JOIN lead_project_details d ON d.lead_id = l.id
`;

export interface LeadFilters {
  status?: string;
  assigned_to?: string;
  source?: string;
  campaign?: string;
  city?: string;
  property_type?: string;
  search?: string;
  overdue?: boolean;
  unassigned?: boolean;
  inactive_hours?: number;
  sort?: "recent" | "oldest" | "next_action" | "priority" | "last_activity" | "score";
  include_archived?: boolean;
  /** Restreint aux leads de ce responsable (vue "mes leads"). */
  mine_user_id?: string;
}

export function listLeads(db: Database.Database, filters: LeadFilters = {}): LeadWithOwner[] {
  const where: string[] = ["l.merged_into_id IS NULL"];
  const params: unknown[] = [];
  if (!filters.include_archived && filters.status !== "archive") {
    where.push("l.status != 'archive'");
  }
  if (filters.status) { where.push("l.status = ?"); params.push(filters.status); }
  if (filters.assigned_to) { where.push("l.assigned_to = ?"); params.push(filters.assigned_to); }
  if (filters.mine_user_id) { where.push("(l.assigned_to = ? OR l.assigned_to IS NULL)"); params.push(filters.mine_user_id); }
  if (filters.source) { where.push("l.source = ?"); params.push(filters.source); }
  if (filters.campaign) { where.push("l.campaign = ?"); params.push(filters.campaign); }
  if (filters.city) { where.push("d.city LIKE ?"); params.push(`%${filters.city}%`); }
  if (filters.property_type) { where.push("d.property_type = ?"); params.push(filters.property_type); }
  if (filters.unassigned) { where.push("l.assigned_to IS NULL"); }
  if (filters.overdue) { where.push("l.next_action_at IS NOT NULL AND l.next_action_at < ?"); params.push(todayStr()); }
  if (filters.inactive_hours) {
    const cutoff = new Date(Date.now() - filters.inactive_hours * 3600 * 1000).toISOString();
    where.push("l.last_activity_at < ?");
    params.push(cutoff);
  }
  if (filters.search?.trim()) {
    where.push("(l.display_name LIKE ? OR l.company_name LIKE ? OR l.normalized_phone LIKE ? OR l.email LIKE ?)");
    const s = `%${filters.search.trim()}%`;
    params.push(s, s, s, s);
  }

  const order = {
    recent: "l.created_at DESC",
    oldest: "l.created_at ASC",
    next_action: "l.next_action_at IS NULL, l.next_action_at ASC",
    priority: "CASE l.priority WHEN 'urgente' THEN 0 WHEN 'haute' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END",
    last_activity: "l.last_activity_at ASC",
    score: "l.qualification_score IS NULL, l.qualification_score DESC",
  }[filters.sort ?? "recent"];

  return db
    .prepare(`${LEAD_SELECT} WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT 500`)
    .all(...params) as LeadWithOwner[];
}

export interface TodayData {
  urgentNoReply: LeadWithOwner[];
  toAssign: LeadWithOwner[];
  firstContact: LeadWithOwner[];
  overdueFollowUps: LeadWithOwner[];
  todayFollowUps: LeadWithOwner[];
  qualifying: LeadWithOwner[];
  readyForGuide: LeadWithOwner[];
  recentActivity: (LeadActivity & { lead_name: string; user_name: string | null })[];
}

/** Données de l'écran « Aujourd'hui », filtrées selon le rôle. */
export function todayScreen(db: Database.Database, user: Profile): TodayData {
  const today = todayStr();
  const mine = user.role === "sales" ? "AND (l.assigned_to = ? OR l.assigned_to IS NULL)" : "";
  const mineParams = user.role === "sales" ? [user.id] : [];
  const cutoff24h = new Date(Date.now() - 24 * 3600 * 1000).toISOString();

  const q = (sql: string, params: unknown[] = []) =>
    db.prepare(sql).all(...params) as LeadWithOwner[];

  return {
    urgentNoReply: q(
      `${LEAD_SELECT} WHERE l.merged_into_id IS NULL AND l.status = 'contacte' AND l.last_activity_at < ? ${mine} ORDER BY l.last_activity_at ASC LIMIT 20`,
      [cutoff24h, ...mineParams],
    ),
    toAssign: q(
      `${LEAD_SELECT} WHERE l.merged_into_id IS NULL AND l.status IN ('nouveau', 'a_attribuer') ORDER BY l.created_at ASC LIMIT 20`,
    ),
    firstContact: q(
      `${LEAD_SELECT} WHERE l.merged_into_id IS NULL AND l.status = 'premier_contact' ${mine} ORDER BY l.created_at ASC LIMIT 20`,
      mineParams,
    ),
    overdueFollowUps: q(
      `${LEAD_SELECT} WHERE l.merged_into_id IS NULL AND l.status NOT IN ('archive','non_qualifie','perdu')
       AND l.next_action_at IS NOT NULL AND l.next_action_at < ? ${mine} ORDER BY l.next_action_at ASC LIMIT 20`,
      [today, ...mineParams],
    ),
    todayFollowUps: q(
      `${LEAD_SELECT} WHERE l.merged_into_id IS NULL AND l.status NOT IN ('archive','non_qualifie','perdu')
       AND l.next_action_at = ? ${mine} ORDER BY l.priority DESC LIMIT 20`,
      [today, ...mineParams],
    ),
    qualifying: q(
      `${LEAD_SELECT} WHERE l.merged_into_id IS NULL AND l.status = 'qualification' ${mine} ORDER BY l.last_activity_at ASC LIMIT 20`,
      mineParams,
    ),
    readyForGuide: q(
      `${LEAD_SELECT} WHERE l.merged_into_id IS NULL AND l.status IN ('qualifie', 'pret_guide') ${mine} ORDER BY l.updated_at DESC LIMIT 20`,
      mineParams,
    ),
    recentActivity: db
      .prepare(
        `SELECT a.*, l.display_name AS lead_name, p.full_name AS user_name
         FROM lead_activities a
         JOIN leads l ON l.id = a.lead_id
         LEFT JOIN profiles p ON p.id = a.created_by
         ORDER BY a.created_at DESC LIMIT 15`,
      )
      .all() as TodayData["recentActivity"],
  };
}

export interface DashboardStats {
  newToday: number;
  newThisWeek: number;
  unassigned: number;
  noFirstContact: number;
  awaitingReply: number;
  overdueFollowUps: number;
  qualifying: number;
  qualified: number;
  readyForGuide: number;
  disqualified: number;
  avgHoursToFirstContact: number | null;
  qualificationRate: number | null;
  bySource: { source: string; count: number }[];
  byCampaign: { campaign: string; count: number }[];
  byOwner: { owner: string; count: number }[];
}

export interface StatsFilters {
  from?: string; // ISO date
  to?: string;
  assigned_to?: string;
  source?: string;
  campaign?: string;
}

export function dashboardStats(db: Database.Database, filters: StatsFilters = {}): DashboardStats {
  const where: string[] = ["merged_into_id IS NULL"];
  const params: unknown[] = [];
  if (filters.from) { where.push("created_at >= ?"); params.push(filters.from); }
  if (filters.to) { where.push("created_at <= ?"); params.push(filters.to + "T23:59:59.999Z"); }
  if (filters.assigned_to) { where.push("assigned_to = ?"); params.push(filters.assigned_to); }
  if (filters.source) { where.push("source = ?"); params.push(filters.source); }
  if (filters.campaign) { where.push("campaign = ?"); params.push(filters.campaign); }
  const W = where.join(" AND ");

  const count = (extra: string, extraParams: unknown[] = []) =>
    (db.prepare(`SELECT COUNT(*) AS n FROM leads WHERE ${W} ${extra}`).get(...params, ...extraParams) as { n: number }).n;

  const today = todayStr();
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();

  const decided = count(`AND status IN ('qualifie', 'pret_guide', 'non_qualifie')`);
  const qualified = count(`AND status IN ('qualifie', 'pret_guide')`);

  const avgRow = db
    .prepare(
      `SELECT AVG((julianday(a.created_at) - julianday(l.created_at)) * 24) AS h
       FROM leads l JOIN lead_activities a ON a.lead_id = l.id AND a.activity_type = 'first_message_sent'
       WHERE ${W.replace(/\b(created_at|assigned_to|source|campaign|merged_into_id)\b/g, "l.$1")}`,
    )
    .get(...params) as { h: number | null };

  return {
    newToday: count(`AND created_at >= ?`, [today]),
    newThisWeek: count(`AND created_at >= ?`, [weekAgo]),
    unassigned: count(`AND assigned_to IS NULL AND status NOT IN ('archive','non_qualifie','perdu')`),
    noFirstContact: count(`AND status IN ('nouveau','a_attribuer','premier_contact')`),
    awaitingReply: count(`AND status = 'contacte'`),
    overdueFollowUps: count(`AND next_action_at IS NOT NULL AND next_action_at < ? AND status NOT IN ('archive','non_qualifie','perdu')`, [today]),
    qualifying: count(`AND status = 'qualification'`),
    qualified: count(`AND status = 'qualifie'`),
    readyForGuide: count(`AND status = 'pret_guide'`),
    disqualified: count(`AND status = 'non_qualifie'`),
    avgHoursToFirstContact: avgRow.h == null ? null : Math.round(avgRow.h * 10) / 10,
    qualificationRate: decided === 0 ? null : Math.round((qualified / decided) * 100),
    bySource: db.prepare(`SELECT source, COUNT(*) AS count FROM leads WHERE ${W} GROUP BY source ORDER BY count DESC`).all(...params) as DashboardStats["bySource"],
    byCampaign: db.prepare(`SELECT campaign, COUNT(*) AS count FROM leads WHERE ${W} AND campaign IS NOT NULL GROUP BY campaign ORDER BY count DESC`).all(...params) as DashboardStats["byCampaign"],
    byOwner: db.prepare(
      `SELECT COALESCE(p.full_name, 'Sans responsable') AS owner, COUNT(*) AS count
       FROM leads LEFT JOIN profiles p ON p.id = leads.assigned_to WHERE ${W.replace(/\bcreated_at\b/g, "leads.created_at")} GROUP BY owner ORDER BY count DESC`,
    ).all(...params) as DashboardStats["byOwner"],
  };
}

export function activitiesForLead(db: Database.Database, leadId: string) {
  return db
    .prepare(
      `SELECT a.*, p.full_name AS user_name FROM lead_activities a
       LEFT JOIN profiles p ON p.id = a.created_by
       WHERE a.lead_id = ? ORDER BY a.created_at DESC`,
    )
    .all(leadId) as (LeadActivity & { user_name: string | null })[];
}

export function recentActivities(db: Database.Database, limit = 50) {
  return db
    .prepare(
      `SELECT a.*, l.display_name AS lead_name, p.full_name AS user_name
       FROM lead_activities a JOIN leads l ON l.id = a.lead_id
       LEFT JOIN profiles p ON p.id = a.created_by
       ORDER BY a.created_at DESC LIMIT ?`,
    )
    .all(limit) as (LeadActivity & { lead_name: string; user_name: string | null })[];
}

export function teamMembers(db: Database.Database, opts: { includeInactive?: boolean } = {}): (Profile & { active_leads: number })[] {
  const activeFilter = opts.includeInactive ? "" : "WHERE p.active = 1";
  return db
    .prepare(
      `SELECT p.*, (SELECT COUNT(*) FROM leads l WHERE l.assigned_to = p.id AND l.status IN (${ACTIVE_STATUSES.map((s) => `'${s}'`).join(",")})) AS active_leads
       FROM profiles p ${activeFilter} ORDER BY p.full_name`,
    )
    .all() as (Profile & { active_leads: number })[];
}

export function notificationsFor(db: Database.Database, userId: string, limit = 50): Notification[] {
  return db
    .prepare(`SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`)
    .all(userId, limit) as Notification[];
}

export function unreadCount(db: Database.Database, userId: string): number {
  return (db.prepare(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL`).get(userId) as { n: number }).n;
}

export function tasksForToday(db: Database.Database, userId: string | null): (Task & { lead_name: string })[] {
  const today = todayStr();
  const userFilter = userId ? "AND t.assigned_to = ?" : "";
  const params: unknown[] = userId ? [today, userId] : [today];
  return db
    .prepare(
      `SELECT t.*, l.display_name AS lead_name FROM tasks t JOIN leads l ON l.id = t.lead_id
       WHERE t.status IN ('a_faire', 'en_cours') AND t.due_date <= ? ${userFilter}
       ORDER BY t.due_date ASC, t.due_time ASC`,
    )
    .all(...params) as (Task & { lead_name: string })[];
}

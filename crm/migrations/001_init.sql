-- Migration 001 — Schéma initial du module Leads (Phase 1)
-- Dialecte SQLite, structuré pour rester portable vers PostgreSQL/Supabase.

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  role TEXT NOT NULL CHECK (role IN ('admin', 'sales', 'viewer')),
  avatar_url TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  available_for_assignment INTEGER NOT NULL DEFAULT 1,
  password_hash TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  company_name TEXT,
  whatsapp_number TEXT NOT NULL,
  normalized_phone TEXT NOT NULL,
  email TEXT,
  country_code TEXT NOT NULL,
  contact_type TEXT NOT NULL,
  source TEXT NOT NULL,
  campaign TEXT,
  status TEXT NOT NULL CHECK (status IN (
    'nouveau', 'a_attribuer', 'premier_contact', 'contacte',
    'qualification', 'qualifie', 'pret_guide', 'a_relancer',
    'non_qualifie', 'perdu', 'archive'
  )),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('faible', 'normal', 'haute', 'urgente')),
  assigned_to TEXT REFERENCES profiles(id),
  created_by TEXT REFERENCES profiles(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_activity_at TEXT NOT NULL,
  next_action_at TEXT,
  qualification_score INTEGER,
  qualification_level TEXT,
  disqualification_reason TEXT,
  disqualification_comment TEXT,
  lost_reason TEXT,
  lost_comment TEXT,
  archived_at TEXT,
  status_before_archive TEXT,
  merged_into_id TEXT REFERENCES leads(id),
  is_demo INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_assigned ON leads(assigned_to);
CREATE INDEX IF NOT EXISTS idx_leads_phone ON leads(normalized_phone);
CREATE INDEX IF NOT EXISTS idx_leads_next_action ON leads(next_action_at);
CREATE INDEX IF NOT EXISTS idx_leads_last_activity ON leads(last_activity_at);

CREATE TABLE IF NOT EXISTS lead_project_details (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL UNIQUE REFERENCES leads(id) ON DELETE CASCADE,
  property_type TEXT,
  city TEXT,
  area TEXT,
  project_status TEXT,
  is_marketed INTEGER,
  number_of_properties INTEGER,
  has_exact_pin INTEGER,
  location_notes TEXT,
  distribution_channels TEXT, -- JSON array de plateformes
  primary_goal TEXT,
  has_photos INTEGER,
  has_videos INTEGER,
  has_plans INTEGER,
  has_3d_renders INTEGER,
  wants_3d INTEGER,
  preferred_language TEXT,
  desired_deadline TEXT,
  additional_details TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lead_qualification (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL UNIQUE REFERENCES leads(id) ON DELETE CASCADE,
  contact_role TEXT,
  represents_company INTEGER,
  is_decision_maker INTEGER,
  other_decision_makers TEXT,
  decision_maker_status TEXT,
  need_matches_service INTEGER,
  location_confirmable INTEGER,
  project_appears_real INTEGER,
  deadline_is_reasonable INTEGER,
  premium_service_understood INTEGER,
  information_complete INTEGER,
  needs_more_info INTEGER,
  recommendation TEXT,
  score INTEGER,
  current_step INTEGER NOT NULL DEFAULT 1,
  started_at TEXT NOT NULL,
  completed_by TEXT REFERENCES profiles(id),
  completed_at TEXT,
  updated_at TEXT NOT NULL
);

-- Historique immuable : aucune mise à jour ni suppression via l'application.
CREATE TABLE IF NOT EXISTS lead_activities (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  old_value TEXT,
  new_value TEXT,
  created_by TEXT REFERENCES profiles(id),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_activities_lead ON lead_activities(lead_id, created_at);
CREATE INDEX IF NOT EXISTS idx_activities_created ON lead_activities(created_at);

CREATE TABLE IF NOT EXISTS lead_notes (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0,
  mentioned_user_id TEXT REFERENCES profiles(id),
  edited_at TEXT,
  deleted_at TEXT,
  created_by TEXT NOT NULL REFERENCES profiles(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notes_lead ON lead_notes(lead_id);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  task_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'a_faire' CHECK (status IN ('a_faire', 'en_cours', 'terminee', 'reportee', 'annulee')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('faible', 'normal', 'haute', 'urgente')),
  assigned_to TEXT REFERENCES profiles(id),
  due_date TEXT NOT NULL,
  due_time TEXT,
  note TEXT,
  completed_at TEXT,
  created_by TEXT REFERENCES profiles(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tasks_lead ON tasks(lead_id);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned ON tasks(assigned_to, status, due_date);

CREATE TABLE IF NOT EXISTS quick_replies (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  content TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by TEXT REFERENCES profiles(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT,
  lead_id TEXT REFERENCES leads(id) ON DELETE CASCADE,
  read_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read_at, created_at);

CREATE TABLE IF NOT EXISTS lead_assignments (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  previous_owner TEXT REFERENCES profiles(id),
  new_owner TEXT NOT NULL REFERENCES profiles(id),
  reason TEXT,
  assigned_by TEXT REFERENCES profiles(id),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_assignments_lead ON lead_assignments(lead_id);

CREATE TABLE IF NOT EXISTS saved_views (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  filters TEXT NOT NULL, -- JSON
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_saved_views_user ON saved_views(user_id);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

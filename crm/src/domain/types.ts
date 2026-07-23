export type Role = "admin" | "sales" | "viewer";

export type LeadStatus =
  | "nouveau"
  | "a_attribuer"
  | "premier_contact"
  | "contacte"
  | "qualification"
  | "qualifie"
  | "pret_guide"
  | "a_relancer"
  | "non_qualifie"
  | "perdu"
  | "archive";

export type Priority = "faible" | "normal" | "haute" | "urgente";

export type TaskStatus = "a_faire" | "en_cours" | "terminee" | "reportee" | "annulee";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: Role;
  avatar_url: string | null;
  active: number;
  available_for_assignment: number;
  is_demo: number;
  created_at: string;
  updated_at: string;
}

export interface Lead {
  id: string;
  display_name: string;
  company_name: string | null;
  whatsapp_number: string;
  normalized_phone: string;
  email: string | null;
  country_code: string;
  contact_type: string;
  source: string;
  campaign: string | null;
  status: LeadStatus;
  priority: Priority;
  assigned_to: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  last_activity_at: string;
  next_action_at: string | null;
  qualification_score: number | null;
  qualification_level: string | null;
  disqualification_reason: string | null;
  disqualification_comment: string | null;
  lost_reason: string | null;
  lost_comment: string | null;
  archived_at: string | null;
  status_before_archive: string | null;
  merged_into_id: string | null;
  is_demo: number;
}

export interface LeadProjectDetails {
  id: string;
  lead_id: string;
  property_type: string | null;
  city: string | null;
  area: string | null;
  project_status: string | null;
  is_marketed: number | null;
  number_of_properties: number | null;
  has_exact_pin: number | null;
  location_notes: string | null;
  distribution_channels: string | null;
  primary_goal: string | null;
  has_photos: number | null;
  has_videos: number | null;
  has_plans: number | null;
  has_3d_renders: number | null;
  wants_3d: number | null;
  preferred_language: string | null;
  desired_deadline: string | null;
  additional_details: string | null;
  updated_at: string;
}

export interface LeadQualification {
  id: string;
  lead_id: string;
  contact_role: string | null;
  represents_company: number | null;
  is_decision_maker: number | null;
  other_decision_makers: string | null;
  decision_maker_status: string | null;
  need_matches_service: number | null;
  location_confirmable: number | null;
  project_appears_real: number | null;
  deadline_is_reasonable: number | null;
  premium_service_understood: number | null;
  information_complete: number | null;
  needs_more_info: number | null;
  recommendation: string | null;
  score: number | null;
  current_step: number;
  started_at: string;
  completed_by: string | null;
  completed_at: string | null;
  updated_at: string;
}

export interface LeadActivity {
  id: string;
  lead_id: string;
  activity_type: string;
  title: string;
  description: string | null;
  old_value: string | null;
  new_value: string | null;
  created_by: string | null;
  created_at: string;
}

export interface LeadNote {
  id: string;
  lead_id: string;
  content: string;
  pinned: number;
  mentioned_user_id: string | null;
  edited_at: string | null;
  deleted_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  lead_id: string;
  title: string;
  task_type: string;
  status: TaskStatus;
  priority: Priority;
  assigned_to: string | null;
  due_date: string;
  due_time: string | null;
  note: string | null;
  completed_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuickReply {
  id: string;
  title: string;
  category: string;
  content: string;
  active: number;
  sort_order: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string | null;
  lead_id: string | null;
  read_at: string | null;
  created_at: string;
}

export type Role = "admin" | "receptionist" | "doctor";
export type DoctorStatus = "available" | "on_break" | "off";
export type VisitStatus = "booked" | "waiting" | "called" | "in_consult" | "done" | "no_show" | "cancelled";
export type VisitSource = "booking" | "walkin" | "reception";

export interface Clinic {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  address: string | null;
  phone: string | null;
  timezone: string;
  about: string | null;
  near_alert_positions: number;
  created_at: string;
}

export interface Doctor {
  id: string;
  clinic_id: string;
  name: string;
  specialty: string;
  room: string | null;
  fee: number | null;
  avg_consult_min: number;
  status: DoctorStatus;
  is_active: boolean;
  color: string;
}

export interface Schedule {
  id: string;
  doctor_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
  slot_min: number;
}

export interface Staff {
  id: string;
  clinic_id: string;
  user_id: string;
  email: string | null;
  role: Role;
  doctor_id: string | null;
}

export interface AiSummary {
  summary: string;
  urgency: "routine" | "soon" | "urgent";
  red_flags: string[];
  suggested_questions: string[];
  source: "ai" | "rules";
}

export interface Visit {
  id: string;
  clinic_id: string;
  doctor_id: string;
  visit_date: string;
  token: number;
  public_code: string;
  patient_name: string;
  patient_phone: string;
  patient_age: number | null;
  reason: string | null;
  source: VisitSource;
  priority: number;
  priority_reason: string | null;
  scheduled_at: string | null;
  status: VisitStatus;
  checked_in_at: string | null;
  called_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  travel_min: number | null;
  no_show_risk: number | null;
  ai_summary: AiSummary | null;
  created_at: string;
}

export interface QueueRow {
  visit_id: string;
  token: number;
  patient_name: string;
  status: VisitStatus;
  priority: number;
  source: VisitSource;
  scheduled_at: string | null;
  checked_in_at: string | null;
  queue_pos: number;
  eta_min: number;
}

export interface NotificationRow {
  id: number;
  clinic_id: string;
  visit_id: string | null;
  channel: string;
  to_phone: string;
  kind: string;
  body: string;
  status: string;
  error: string | null;
  created_at: string;
}

export interface PublicDoctor {
  id: string;
  name: string;
  specialty: string;
  room: string | null;
  fee: number | null;
  status: DoctorStatus;
  color: string;
  avg_consult_min: number;
  waiting: number;
  schedule: { weekday: number; start: string; end: string }[];
}

export interface PublicClinic {
  id: string;
  name: string;
  slug: string;
  address: string | null;
  phone: string | null;
  about: string | null;
  timezone: string;
  doctors: PublicDoctor[];
}

export interface Ticket {
  code: string;
  token: number;
  status: VisitStatus;
  patient_name: string;
  visit_date: string;
  scheduled_at: string | null;
  source: VisitSource;
  priority: number;
  travel_min: number | null;
  telegram_linked: boolean;
  position: number | null;
  ahead: number;
  eta_min: number | null;
  now_serving: number | null;
  delay_min: number;
  doctor: { name: string; specialty: string; room: string | null; status: DoctorStatus; avg_consult_min: number; color: string };
  clinic: { name: string; slug: string; address: string | null; phone: string | null; timezone: string };
}

export interface DisplayData {
  clinic: { name: string; timezone: string };
  doctors: {
    id: string;
    name: string;
    specialty: string;
    room: string | null;
    status: DoctorStatus;
    color: string;
    avg_consult_min: number;
    serving: { token: number; status: VisitStatus; called_at: string | null } | null;
    next: { token: number; eta_min: number; priority: number }[];
    waiting: number;
  }[];
}

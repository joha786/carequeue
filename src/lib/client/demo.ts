"use client";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DOCTOR_COLORS } from "@/lib/utils";

const DEMO_DOCTORS = [
  { name: "Dr. Nusrat Jahan", specialty: "Cardiology", room: "3", fee: 1200 },
  { name: "Dr. Tanvir Ahmed", specialty: "General Physician", room: "1", fee: 600 },
  { name: "Dr. Farhana Islam", specialty: "Pediatrics", room: "2", fee: 800 },
];
const NAMES = ["Rafiq Hossain", "Sadia Karim", "Abdul Malek", "Mitu Akter", "Jamal Uddin", "Tahmina Begum", "Arif Chowdhury", "Shirin Sultana", "Kamal Pasha", "Nadia Rahman", "Imran Hasan", "Ruma Das"];
const REASONS = ["Fever and headache for 3 days", "Follow-up for blood pressure", "Chest discomfort when climbing stairs", "Child has cough and runny nose", "Routine check-up", "Stomach pain after meals", "Back pain", "Skin rash on arms", "Dizziness in the morning", "Diabetes medication review"];

/** Creates doctors with weekly schedules. Weekend in Bangladesh is Friday, so Saturday to Thursday by default. */
export async function createDefaultDoctors(supabase: SupabaseClient, clinicId: string, demo: boolean, firstDoctor?: { name: string; specialty: string }) {
  const list = demo ? DEMO_DOCTORS : firstDoctor ? [{ ...firstDoctor, room: "1", fee: null as number | null }] : [];
  for (let i = 0; i < list.length; i++) {
    const d = list[i]!;
    const { data: doc, error } = await supabase
      .from("doctors")
      .insert({ clinic_id: clinicId, name: d.name, specialty: d.specialty, room: d.room, fee: d.fee, color: DOCTOR_COLORS[i % DOCTOR_COLORS.length], avg_consult_min: [12, 8, 10][i % 3] })
      .select()
      .single();
    if (error) throw error;
    const rows = [0, 1, 2, 3, 4, 6].flatMap((weekday) => [
      { doctor_id: doc.id, weekday, start_time: "09:00", end_time: "13:00", slot_min: 15 },
      { doctor_id: doc.id, weekday, start_time: "16:00", end_time: "21:00", slot_min: 15 },
    ]);
    const { error: e2 } = await supabase.from("doctor_schedules").insert(rows);
    if (e2) throw e2;
  }
}

/** Adds a realistic morning of patients (some done, one in consultation, several waiting) for demos. */
export async function seedDemoPatients(supabase: SupabaseClient, clinicId: string, tz: string) {
  const { data: doctors } = await supabase.from("doctors").select("id, avg_consult_min").eq("clinic_id", clinicId).eq("is_active", true);
  if (!doctors?.length) return;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
  const now = Date.now();
  const { data: existing } = await supabase.from("visits").select("doctor_id, token").eq("clinic_id", clinicId).eq("visit_date", today);
  const rows: Record<string, unknown>[] = [];
  doctors.forEach((doc, di) => {
    let t = Math.max(0, ...(existing ?? []).filter((e) => e.doctor_id === doc.id).map((e) => e.token));
    const fresh = t === 0;
    for (let k = 0; k < 7; k++) {
      const name = NAMES[(di * 4 + k) % NAMES.length]!;
      const minsAgo = 140 - k * 18;
      const base = {
        clinic_id: clinicId, doctor_id: doc.id, visit_date: today, patient_name: name,
        patient_phone: `01${7 + (k % 3)}${String(10000000 + di * 1000 + k * 37).slice(0, 8)}`,
        patient_age: [34, 71, 4, 45, 29, 66, 52][k], reason: REASONS[(di + k) % REASONS.length],
        source: k % 3 === 0 ? "booking" : k % 3 === 1 ? "walkin" : "reception",
        priority: [0, 1, 1, 0, 0, 1, 0][k], priority_reason: [null, "Senior patient", "Young child", null, null, "Senior patient", null][k],
        checked_in_at: new Date(now - minsAgo * 60000).toISOString(),
        no_show_risk: [0.12, 0.08, 0.2, 0.35, 0.1, 0.18, 0.42][k],
      };
      if (!fresh) {
        if (k >= 3) rows.push({ ...base, token: ++t, status: "waiting", checked_in_at: new Date(now - (6 - k) * 4 * 60000).toISOString() });
      } else if (k < 3) {
        const started = now - (minsAgo - 15) * 60000;
        const dur = (Number(doc.avg_consult_min) + (k - 1) * 2) * 60000;
        rows.push({ ...base, token: ++t, status: "done", called_at: new Date(started - 60000).toISOString(), started_at: new Date(started).toISOString(), finished_at: new Date(started + dur).toISOString() });
      } else if (k === 3) {
        rows.push({ ...base, token: ++t, status: "in_consult", called_at: new Date(now - 6 * 60000).toISOString(), started_at: new Date(now - 5 * 60000).toISOString() });
      } else {
        rows.push({ ...base, token: ++t, status: "waiting" });
      }
    }
  });
  const { error } = await supabase.from("visits").insert(rows);
  if (error) throw error;
}

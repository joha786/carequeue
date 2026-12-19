import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SITE_URL } from "@/lib/env";
import { sendMessage } from "./sms";

interface QueueRow { visit_id: string; token: number; queue_pos: number; eta_min: number; scheduled_at: string | null }

const link = (code: string) => `${SITE_URL}/t/${code}`;
const fmt = (iso: string, tz: string) => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(iso));

/**
 * Re-evaluates one doctor's queue and sends every alert that is now due:
 * - "your turn" to a patient who was just called
 * - "almost your turn" when a patient is within N places
 * - "leave now" when the wait is about to drop below their travel time
 * - delay notices when the doctor is running late against booked times
 */
export async function runQueueAlerts(admin: SupabaseClient, doctorId: string, event: string, visitId?: string) {
  const { data: doctor } = await admin.from("doctors").select("*, clinics(*)").eq("id", doctorId).single();
  if (!doctor) return { sent: 0 };
  const clinic = doctor.clinics as { id: string; name: string; timezone: string; near_alert_positions: number };
  const place = doctor.room ? `Room ${doctor.room}` : doctor.name;
  let sent = 0;

  if (event === "called" && visitId) {
    const { data: v } = await admin.from("visits").select("*").eq("id", visitId).single();
    if (v) {
      await sendMessage(admin, { clinicId: clinic.id, visitId: v.id, to: v.patient_phone, telegramChatId: v.telegram_chat_id, kind: "your_turn", body: `${clinic.name}: It's your turn (token ${v.token}). Please go to ${place} now.` });
      sent++;
    }
  }

  const { data: queue } = await admin.rpc("queue_for_doctor", { p_doctor: doctorId });
  const rows = (queue ?? []) as QueueRow[];
  if (rows.length) {
    const { data: visits } = await admin.from("visits").select("*").in("id", rows.map((r) => r.visit_id));
    const byId = new Map((visits ?? []).map((v) => [v.id, v]));

    for (const r of rows) {
      const v = byId.get(r.visit_id);
      if (!v) continue;
      const patch: Record<string, unknown> = {};

      if (event === "doctor_on_break" && r.queue_pos <= 3) {
        await sendMessage(admin, { clinicId: clinic.id, visitId: v.id, to: v.patient_phone, telegramChatId: v.telegram_chat_id, kind: "break", body: `${clinic.name}: ${doctor.name} is taking a short break. You're still #${r.queue_pos} in line. Live wait: ${link(v.public_code)}` });
        sent++;
      }
      if (!v.alerted_near && r.queue_pos <= clinic.near_alert_positions && r.queue_pos > 1) {
        await sendMessage(admin, { clinicId: clinic.id, visitId: v.id, to: v.patient_phone, telegramChatId: v.telegram_chat_id, kind: "near", body: `${clinic.name}: Almost your turn. ${r.queue_pos - 1} patient(s) ahead of you, about ${r.eta_min} min. Please stay near ${place}.` });
        patch.alerted_near = true; sent++;
      }
      if (!v.alerted_leave && v.travel_min && v.travel_min > 0 && r.eta_min <= v.travel_min + 5) {
        await sendMessage(admin, { clinicId: clinic.id, visitId: v.id, to: v.patient_phone, telegramChatId: v.telegram_chat_id, kind: "leave_now", body: `${clinic.name}: Leave now. You're #${r.queue_pos} in line, about ${r.eta_min} min to your turn. Track live: ${link(v.public_code)}` });
        patch.alerted_leave = true; sent++;
      }
      if (v.scheduled_at) {
        const predicted = Date.now() + r.eta_min * 60000;
        const delay = Math.round((predicted - new Date(v.scheduled_at).getTime()) / 60000);
        if (delay >= 15 && (v.last_eta_sent == null || Math.abs(delay - v.last_eta_sent) >= 15)) {
          await sendMessage(admin, { clinicId: clinic.id, visitId: v.id, to: v.patient_phone, telegramChatId: v.telegram_chat_id, kind: "delay", body: `${clinic.name}: ${doctor.name} is running about ${delay} min late. Your new estimated time is ${fmt(new Date(predicted).toISOString(), clinic.timezone)}. Live: ${link(v.public_code)}` });
          patch.last_eta_sent = delay; sent++;
        }
      }
      if (Object.keys(patch).length) await admin.from("visits").update(patch).eq("id", v.id);
    }
  }

  // Booked patients who have not arrived yet also hear about delays, so they can come later.
  const { data: delayMin } = await admin.rpc("doctor_delay", { p_doctor: doctorId });
  const delay = Number(delayMin ?? 0);
  if (delay >= 15) {
    const soon = new Date(Date.now() + 3 * 3600000).toISOString();
    const { data: booked } = await admin.from("visits").select("*").eq("doctor_id", doctorId).eq("status", "booked")
      .gte("scheduled_at", new Date().toISOString()).lte("scheduled_at", soon);
    for (const v of booked ?? []) {
      if (v.last_eta_sent != null && Math.abs(delay - v.last_eta_sent) < 15) continue;
      const newTime = new Date(new Date(v.scheduled_at).getTime() + delay * 60000).toISOString();
      await sendMessage(admin, { clinicId: clinic.id, visitId: v.id, to: v.patient_phone, telegramChatId: v.telegram_chat_id, kind: "delay", body: `${clinic.name}: ${doctor.name} is running about ${delay} min late. You can arrive around ${fmt(newTime, clinic.timezone)} instead of ${fmt(v.scheduled_at, clinic.timezone)}. Live: ${link(v.public_code)}` });
      await admin.from("visits").update({ last_eta_sent: delay }).eq("id", v.id);
      sent++;
    }
  }
  return { sent };
}

import { NextResponse, type NextRequest } from "next/server";
import { SITE_URL } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";
import { sendMessage } from "@/lib/server/sms";
import { runQueueAlerts } from "@/lib/server/queue-alerts";

/** Called by the public page right after a patient books or joins. Sends one confirmation per ticket. */
export async function POST(req: NextRequest) {
  const { code } = (await req.json().catch(() => ({}))) as { code?: string };
  if (!code || !/^[a-f0-9]{12}$/.test(code)) return NextResponse.json({ error: "Invalid code" }, { status: 400 });
  try {
    const admin = supabaseAdmin();
    const { data: v } = await admin.from("visits").select("*, doctors(name, room), clinics(name, timezone)").eq("public_code", code).maybeSingle();
    if (!v) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const { count } = await admin.from("notifications").select("id", { count: "exact", head: true }).eq("visit_id", v.id).in("kind", ["booking_confirmed", "joined"]);
    if (count) return NextResponse.json({ ok: true, duplicate: true });

    const clinic = v.clinics as { name: string; timezone: string };
    const doctor = v.doctors as { name: string };
    const url = `${SITE_URL}/t/${code}`;
    if (v.source === "booking" && v.scheduled_at) {
      const when = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: clinic.timezone }).format(new Date(v.scheduled_at));
      await sendMessage(admin, { clinicId: v.clinic_id, visitId: v.id, to: v.patient_phone, telegramChatId: v.telegram_chat_id, kind: "booking_confirmed", body: `${clinic.name}: Appointment confirmed with ${doctor.name} on ${when}. Token ${v.token}. Manage or check in: ${url}` });
    } else {
      await sendMessage(admin, { clinicId: v.clinic_id, visitId: v.id, to: v.patient_phone, telegramChatId: v.telegram_chat_id, kind: "joined", body: `${clinic.name}: You're in the queue for ${doctor.name}, token ${v.token}. Track your turn live: ${url}` });
      await runQueueAlerts(admin, v.doctor_id, "joined", v.id);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}

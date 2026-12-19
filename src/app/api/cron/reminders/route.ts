import { connection, NextResponse, type NextRequest } from "next/server";
import { SITE_URL } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";
import { sendMessage } from "@/lib/server/sms";

/** Daily job (see vercel.json): reminds patients about tomorrow's appointments. */
export async function GET(req: NextRequest) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = supabaseAdmin();
  const from = new Date(Date.now() + 6 * 3600000).toISOString();
  const to = new Date(Date.now() + 36 * 3600000).toISOString();
  const { data: visits } = await admin.from("visits").select("*, doctors(name), clinics(name, timezone)").eq("status", "booked").gte("scheduled_at", from).lte("scheduled_at", to);
  let sent = 0;
  for (const v of visits ?? []) {
    const { count } = await admin.from("notifications").select("id", { count: "exact", head: true }).eq("visit_id", v.id).eq("kind", "reminder");
    if (count) continue;
    const clinic = v.clinics as { name: string; timezone: string };
    const when = new Intl.DateTimeFormat("en-US", { weekday: "long", hour: "numeric", minute: "2-digit", timeZone: clinic.timezone }).format(new Date(v.scheduled_at));
    await sendMessage(admin, { clinicId: v.clinic_id, visitId: v.id, to: v.patient_phone, telegramChatId: v.telegram_chat_id, kind: "reminder", body: `${clinic.name}: Reminder of your visit with ${(v.doctors as { name: string }).name} on ${when}. Can't make it? Cancel here so someone else can use the slot: ${SITE_URL}/t/${v.public_code}` });
    sent++;
  }
  return NextResponse.json({ sent });
}

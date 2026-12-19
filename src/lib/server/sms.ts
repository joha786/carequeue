import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendTelegram, telegramEnabled } from "./telegram";

/** Turns local numbers into E.164. Bangladeshi 01XXXXXXXXX becomes +8801XXXXXXXXX. */
export function toE164(raw: string): string | null {
  const s = raw.replace(/[^\d+]/g, "");
  if (!s || s === "n/a") return null;
  if (s.startsWith("+")) return s.length >= 9 ? s : null;
  if (/^01\d{9}$/.test(s)) return `+88${s}`;
  if (/^8801\d{9}$/.test(s)) return `+${s}`;
  if (s.length >= 10) return `+${s}`;
  return null;
}

interface SendArgs {
  clinicId: string;
  visitId?: string | null;
  to: string;
  kind: string;
  body: string;
  /** Telegram chat linked to this visit, if the patient tapped "Get alerts on Telegram". */
  telegramChatId?: number | string | null;
}

/**
 * Delivers a patient alert on every channel that is available:
 * - Telegram (free) when the patient linked their ticket to the bot
 * - SMS or WhatsApp through Twilio when Twilio keys are set
 * - otherwise the SMS is recorded as "simulated", so the flow can be demoed for free
 * Every attempt is logged in the notifications table and shown on the Messages page.
 */
export async function sendMessage(admin: SupabaseClient, args: SendArgs) {
  const { clinicId, visitId, kind, body, telegramChatId } = args;
  let telegramOk = false;
  if (telegramChatId && telegramEnabled()) {
    const r = await sendTelegram(telegramChatId, body);
    telegramOk = r.ok;
    await admin.from("notifications").insert({
      clinic_id: clinicId, visit_id: visitId ?? null, channel: "telegram", to_phone: `tg:${telegramChatId}`, kind, body,
      status: r.ok ? "sent" : "failed", error: r.ok ? null : r.description ?? "Telegram error",
    });
  }
  const twilioReady = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER);
  // Telegram already reached the patient and there is no real SMS provider: skip the simulated SMS.
  if (telegramOk && !twilioReady) return { status: "sent" as const };
  return sendSms(admin, args);
}

async function sendSms(admin: SupabaseClient, { clinicId, visitId, to, kind, body }: SendArgs) {
  const phone = toE164(to);
  if (!phone) return { status: "skipped" as const };
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  const whatsapp = process.env.TWILIO_CHANNEL === "whatsapp";
  let status = "simulated";
  let error: string | null = null;

  if (sid && token && from) {
    try {
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: "Basic " + Buffer.from(`${sid}:${token}`).toString("base64"),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          To: whatsapp ? `whatsapp:${phone}` : phone,
          From: whatsapp ? `whatsapp:${from}` : from,
          Body: body,
        }),
      });
      if (res.ok) status = "sent";
      else {
        status = "failed";
        error = ((await res.json().catch(() => ({}))) as { message?: string }).message ?? `HTTP ${res.status}`;
      }
    } catch (e) {
      status = "failed";
      error = e instanceof Error ? e.message : "Network error";
    }
  }

  await admin.from("notifications").insert({
    clinic_id: clinicId, visit_id: visitId ?? null, channel: whatsapp ? "whatsapp" : "sms", to_phone: phone, kind, body, status, error,
  });
  return { status };
}

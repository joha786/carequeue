import { NextResponse, type NextRequest } from "next/server";
import { SITE_URL } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/server";
import { sendTelegram, webhookSecret } from "@/lib/server/telegram";

interface TgUpdate {
  message?: { text?: string; chat: { id: number; type: string }; from?: { first_name?: string } };
}

interface TicketJson {
  token: number; status: string; position: number | null; ahead: number; eta_min: number | null; now_serving: number | null;
  scheduled_at: string | null; doctor: { name: string; room: string | null }; clinic: { name: string; timezone: string };
}

const ACTIVE = ["booked", "waiting", "called", "in_consult"];

function describe(t: TicketJson, code: string) {
  const where = t.doctor.room ? `Room ${t.doctor.room}` : t.doctor.name;
  const head = `${t.clinic.name} · Token ${t.token} · ${t.doctor.name}`;
  let line: string;
  switch (t.status) {
    case "booked": {
      const when = t.scheduled_at
        ? new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: t.clinic.timezone }).format(new Date(t.scheduled_at))
        : "soon";
      line = `Appointment: ${when}. On the day, open your ticket and tap "I've arrived".`;
      break;
    }
    case "waiting":
      line = `You're #${t.position ?? "?"} in line (${t.ahead} ahead), about ${t.eta_min ?? "?"} min. Now serving: ${t.now_serving ?? "starting soon"}.`;
      break;
    case "called": line = `It's your turn! Please go to ${where} now.`; break;
    case "in_consult": line = "You're with the doctor now."; break;
    default: line = `Status: ${t.status.replace("_", " ")}.`;
  }
  return `${head}\n${line}\nLive ticket: ${SITE_URL}/t/${code}`;
}

async function linkTicket(chatId: number, code: string) {
  const admin = supabaseAdmin();
  const { data: v, error: findErr } = await admin.from("visits").select("id, status, public_code").eq("public_code", code).maybeSingle();
  if (findErr) throw new Error(`find visit: ${findErr.message}`);
  if (!v) return sendTelegram(chatId, "I couldn't find that ticket. Open your ticket page and tap \"Get alerts on Telegram\" again.");
  if (!ACTIVE.includes(v.status)) return sendTelegram(chatId, "This visit is already finished or cancelled, so there's nothing to follow.");
  const { error: linkErr } = await admin.from("visits").update({ telegram_chat_id: chatId }).eq("id", v.id);
  if (linkErr) throw new Error(`link ticket (did you run the latest SQL migration?): ${linkErr.message}`);
  const { data: t, error: tErr } = await admin.rpc("get_ticket", { p_code: code });
  if (tErr || !t) throw new Error(`get_ticket: ${tErr?.message ?? "no data"}`);
  return sendTelegram(chatId,
    `✅ Telegram alerts are on.\n\n${describe(t as TicketJson, code)}\n\nI'll message you when it's almost your turn, when it's time to leave, when it's your turn, and if the doctor runs late.\n\nCommands: /status to check your place, /stop to turn alerts off.`);
}

export async function POST(req: NextRequest) {
  // Telegram sends this header on every update once the webhook is set up with our secret.
  const secret = webhookSecret();
  if (!secret || req.headers.get("x-telegram-bot-api-secret-token") !== secret) {
    console.warn("[telegram] rejected update: secret header missing or different. Open /api/telegram/setup once to fix it.");
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const update = (await req.json().catch(() => ({}))) as TgUpdate;
  const msg = update.message;
  if (!msg?.text || msg.chat.type !== "private") return NextResponse.json({ ok: true });

  const chatId = msg.chat.id;
  const text = msg.text.trim();
  const [cmd, arg] = text.split(/\s+/, 2);
  console.log("[telegram] update", { cmd, hasArg: Boolean(arg) });

  try {
    // Created only when a command needs the database, so the welcome reply never depends on it.
    const admin = () => supabaseAdmin();
    if (cmd === "/start" && arg && /^[a-f0-9]{12}$/.test(arg)) {
      await linkTicket(chatId, arg);
    } else if (/^[a-f0-9]{12}$/.test(text)) {
      await linkTicket(chatId, text);
    } else if (cmd === "/status") {
      const { data: visits } = await admin().from("visits").select("public_code").eq("telegram_chat_id", chatId).in("status", ACTIVE);
      if (!visits?.length) await sendTelegram(chatId, "You have no active tickets linked. Open your ticket page and tap \"Get alerts on Telegram\".");
      for (const v of visits ?? []) {
        const { data: t } = await admin().rpc("get_ticket", { p_code: v.public_code });
        if (t) await sendTelegram(chatId, describe(t as TicketJson, v.public_code));
      }
    } else if (cmd === "/stop") {
      await admin().from("visits").update({ telegram_chat_id: null }).eq("telegram_chat_id", chatId);
      await sendTelegram(chatId, "Alerts turned off. You'll still get SMS if the clinic has it set up. Send /status any time.");
    } else {
      await sendTelegram(chatId,
        `Hi${msg.from?.first_name ? ` ${msg.from.first_name}` : ""}! I send live clinic queue updates.\n\nTo start, book or join a queue, then on your ticket page tap "Get alerts on Telegram". You can also paste your 12-character ticket code here.\n\nCommands: /status, /stop`);
    }
  } catch (e) {
    console.error("[telegram] webhook error:", e instanceof Error ? e.message : e);
    await sendTelegram(chatId, "Sorry, something went wrong on our side. Please try again in a minute.");
  }
  // Always answer 200 so Telegram does not retry the same update.
  return NextResponse.json({ ok: true });
}

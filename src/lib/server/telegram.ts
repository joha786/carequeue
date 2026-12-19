import "server-only";
import { createHash } from "node:crypto";

const API = "https://api.telegram.org";

/** The bot token from Vercel, with stray spaces, quotes or newlines removed. */
export function botToken() {
  return (process.env.TELEGRAM_BOT_TOKEN ?? "").trim().replace(/^["']|["']$/g, "");
}

export function telegramEnabled() {
  return Boolean(botToken());
}

/**
 * The secret Telegram sends with every update. It is derived from the bot token,
 * so there is no separate value to copy and nothing that can get out of sync.
 */
export function webhookSecret() {
  const token = botToken();
  return token ? createHash("sha256").update(`carequeue-webhook:${token}`).digest("hex").slice(0, 48) : "";
}

/** Calls a Telegram Bot API method. Free, no per-message cost. */
export async function telegramApi<T = unknown>(method: string, body: Record<string, unknown>): Promise<{ ok: boolean; result?: T; description?: string }> {
  const token = botToken();
  if (!token) return { ok: false, description: "TELEGRAM_BOT_TOKEN is not set" };
  try {
    const res = await fetch(`${API}/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return (await res.json()) as { ok: boolean; result?: T; description?: string };
  } catch (e) {
    return { ok: false, description: e instanceof Error ? e.message : "Network error" };
  }
}

/** Sends a message. Any https link to a ticket page also gets an "Open live ticket" button. */
export async function sendTelegram(chatId: number | string, text: string) {
  const url = text.match(/https:\/\/\S+\/t\/[a-f0-9]{12}/)?.[0];
  const res = await telegramApi("sendMessage", {
    chat_id: chatId, text, disable_web_page_preview: true,
    ...(url ? { reply_markup: { inline_keyboard: [[{ text: "Open live ticket", url }]] } } : {}),
  });
  if (!res.ok) console.error("[telegram] sendMessage failed:", res.description);
  return res;
}

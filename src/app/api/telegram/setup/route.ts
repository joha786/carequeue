import { connection, NextResponse, type NextRequest } from "next/server";
import { botToken, telegramApi, webhookSecret } from "@/lib/server/telegram";

/**
 * One-click bot setup. After deploying, open https://<your-site>/api/telegram/setup
 * It points the bot at this site's webhook and registers the /status and /stop commands.
 * No key is needed: it can only connect the bot to this same site, and the webhook
 * secret is derived from TELEGRAM_BOT_TOKEN, which never leaves the server.
 */
export async function GET(req: NextRequest) {
  await connection();
  if (!botToken()) {
    return NextResponse.json({ ok: false, error: "TELEGRAM_BOT_TOKEN is not set on the server. Add it in Vercel (Settings → Environment Variables, Production), redeploy, then open this page again." }, { status: 400 });
  }
  const me = await telegramApi<{ username: string }>("getMe", {});
  if (!me.ok) {
    return NextResponse.json({ ok: false, error: `Telegram rejected TELEGRAM_BOT_TOKEN (${me.description ?? "unknown error"}). Copy the token from @BotFather again, update it in Vercel, redeploy and retry.` }, { status: 400 });
  }
  const webhookUrl = `${req.nextUrl.origin}/api/telegram/webhook`;
  const hook = await telegramApi("setWebhook", { url: webhookUrl, secret_token: webhookSecret(), allowed_updates: ["message"] });
  const cmds = await telegramApi("setMyCommands", {
    commands: [
      { command: "status", description: "Check your place in the queue" },
      { command: "stop", description: "Turn off queue alerts" },
    ],
  });
  const ok = hook.ok && cmds.ok;
  const username = me.result?.username ?? "";
  const envName = (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? "").trim().replace(/^@/, "");
  return NextResponse.json({
    ok,
    bot: `@${username}`,
    webhook: webhookUrl,
    message: ok
      ? envName.toLowerCase() === username.toLowerCase()
        ? "Done. Send /start to the bot to test it."
        : `Webhook set, but NEXT_PUBLIC_TELEGRAM_BOT_USERNAME is "${envName}". Set it to ${username} in Vercel and redeploy so the ticket page opens the right bot.`
      : hook.description ?? cmds.description,
  }, { status: ok ? 200 : 500 });
}

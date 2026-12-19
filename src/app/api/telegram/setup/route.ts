import { connection, NextResponse, type NextRequest } from "next/server";
import { telegramApi } from "@/lib/server/telegram";

/**
 * One-click bot setup. After deploying, open:
 *   https://<your-site>/api/telegram/setup?key=<TELEGRAM_WEBHOOK_SECRET>
 * It points the bot at this site's webhook and registers the /status and /stop commands.
 */
export async function GET(req: NextRequest) {
  await connection();
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!process.env.TELEGRAM_BOT_TOKEN || !secret) {
    return NextResponse.json({ ok: false, error: "Add TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET in Vercel, redeploy, then open this page again." }, { status: 400 });
  }
  if (req.nextUrl.searchParams.get("key") !== secret) {
    return NextResponse.json({ ok: false, error: "Wrong key. Use ?key= followed by your TELEGRAM_WEBHOOK_SECRET." }, { status: 401 });
  }
  if (!/^[A-Za-z0-9_-]{8,256}$/.test(secret)) {
    return NextResponse.json({ ok: false, error: "TELEGRAM_WEBHOOK_SECRET may only use letters, numbers, _ and - (8 or more characters)." }, { status: 400 });
  }
  const webhookUrl = `${req.nextUrl.origin}/api/telegram/webhook`;
  const hook = await telegramApi("setWebhook", { url: webhookUrl, secret_token: secret, allowed_updates: ["message"], drop_pending_updates: true });
  const cmds = await telegramApi("setMyCommands", {
    commands: [
      { command: "status", description: "Check your place in the queue" },
      { command: "stop", description: "Turn off queue alerts" },
    ],
  });
  const me = await telegramApi<{ username: string }>("getMe", {});
  const ok = hook.ok && cmds.ok && me.ok;
  return NextResponse.json({
    ok,
    bot: me.result?.username ? `@${me.result.username}` : null,
    webhook: webhookUrl,
    message: ok
      ? `Done. Make sure NEXT_PUBLIC_TELEGRAM_BOT_USERNAME is set to ${me.result?.username} in Vercel so the ticket page shows the Telegram button.`
      : hook.description ?? cmds.description ?? me.description,
  }, { status: ok ? 200 : 500 });
}

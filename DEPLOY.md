# Deploy CareQueue to Supabase and Vercel

About 15 minutes. You need a GitHub account, a Supabase account and a Vercel account. All three free plans are enough.

## 1. Put the code on GitHub

1. Unzip `carequeue.zip`. It already contains the code and its git history.
2. Create a new **empty** repository on GitHub named `carequeue` (no README, no .gitignore). Private or public both work.
3. In the unzipped `carequeue` folder run:

```bash
git remote add origin https://github.com/<your-username>/carequeue.git
git branch -M main
git push -u origin main
```

## 2. Create the Supabase project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) and click **New project**.
2. Pick a name (for example `carequeue`), set a database password, and choose the region closest to your users (for Bangladesh, **Singapore** or **Mumbai**). Click **Create new project** and wait about a minute.
3. Open **SQL Editor** in the left menu, click **New query**, paste the whole file `supabase/migrations/0001_carequeue.sql`, and click **Run**. You should see "Success. No rows returned".
4. Open **Project Settings > API Keys** and copy three values:
   - **Project URL** (looks like `https://abcd1234.supabase.co`)
   - **Publishable key** (starts with `sb_publishable_`)
   - **Secret key** (starts with `sb_secret_`). Click reveal. Keep this private.

   If your project only shows the older `anon` and `service_role` keys, use those instead. They work the same.

## 3. Deploy on Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import your `carequeue` GitHub repository. Vercel detects Next.js automatically.
2. Open **Environment Variables** and add:

| Name | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | your Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | your publishable key |
| `SUPABASE_SECRET_KEY` | your secret key |
| `NEXT_PUBLIC_SITE_URL` | leave for now, you add it in step 4 |

3. Click **Deploy**. After about two minutes you get a URL such as `https://carequeue-abc.vercel.app`.

## 4. Connect the two

1. In Vercel, open your project > **Settings > Environment Variables**, set `NEXT_PUBLIC_SITE_URL` to your Vercel URL (no trailing slash), then go to **Deployments**, open the latest one and click **Redeploy**. This makes SMS links point at your site.
2. In Supabase, open **Authentication > URL Configuration**:
   - **Site URL**: your Vercel URL
   - **Redirect URLs**: add `https://<your-vercel-url>/auth/callback` (and `http://localhost:3000/auth/callback` for local work)
3. Optional for quick testing: **Authentication > Sign In / Providers > Email**, turn off **Confirm email** so you can sign in right after signing up. Turn it back on before real users join.

## 5. Try it

1. Open your Vercel URL, click **Start free**, create an account and set up your clinic. Leave **Fill with demo data** ticked.
2. Open **Live queue** and press **Call next patient**.
3. Open **Settings** and scan the walk-in QR code with your phone to join the queue as a patient.
4. Open the **Waiting-room TV** link on a second screen and click **Tap to enable sound**.

## Optional extras

### Real SMS or WhatsApp (Twilio)

Without these, messages are simulated and shown under **Messages**, which is fine for a demo.

1. Create a Twilio account and get a phone number that can send SMS to your country.
2. Add in Vercel: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` (like `+15551234567`). For WhatsApp also set `TWILIO_CHANNEL=whatsapp`.
3. Redeploy.

Trial Twilio accounts can only text numbers you have verified in Twilio.

### AI symptom summaries (Claude)

Without a key, doctors get a rule-based summary that flags red-flag symptoms.

1. Create an API key at [platform.claude.com](https://platform.claude.com).
2. Add `ANTHROPIC_API_KEY` in Vercel and redeploy.

### Daily reminders

`vercel.json` schedules `/api/cron/reminders` once a day at 12:00 UTC (6 PM in Dhaka) to remind patients about tomorrow's appointments. To protect it, add a `CRON_SECRET` environment variable in Vercel with any long random string. Vercel sends it automatically.

## Troubleshooting

| Problem | Fix |
|---|---|
| Sign-up says "check your email" but no email arrives | Supabase's built-in email is rate limited. Turn off **Confirm email** while testing, or add your own SMTP under **Authentication > Emails**. |
| The email link opens `localhost` | Set **Site URL** in Supabase to your Vercel URL (step 4). |
| Queue does not update live | Make sure the SQL file ran completely. It adds the tables to Supabase Realtime at the end. |
| "SUPABASE_SECRET_KEY is not set" in Vercel logs | Add the secret key in Vercel and redeploy. |
| "That link is taken" on setup | Choose another clinic link. |

# CareQueue: the beginner's guide to building and going live

Follow the steps in order. It takes about 30 to 40 minutes the first time. Everything here is free.

**What you will end up with:** a live website (for example `https://carequeue-joha.vercel.app`) where clinics sign up, patients book or join the queue, and patients get free queue alerts on Telegram.

**How the pieces fit:**

- **GitHub** stores your code.
- **Supabase** is the database and handles staff log-ins.
- **Vercel** builds the code from GitHub and hosts the website.
- **Telegram bot** sends free messages to patients.

---

## Step 0. Install the tools (one time, about 10 minutes)

Install these on your computer:

1. **Node.js** (the LTS version) from [nodejs.org](https://nodejs.org). It runs the app.
2. **Git** from [git-scm.com](https://git-scm.com/downloads). It sends code to GitHub.
3. **VS Code** from [code.visualstudio.com](https://code.visualstudio.com) (optional, but nice for opening the code).

Check they work. Open a terminal (Windows: search for **PowerShell**; Mac: **Terminal**) and run:

```bash
node -v
git -v
```

Each should print a version number.

---

## Step 1. Unzip the code

1. Unzip `carequeue.zip` somewhere easy, such as `Documents/carequeue`.
2. In the terminal, go into the folder:

```bash
cd Documents/carequeue
```

3. Install the app's packages (takes 1 to 2 minutes):

```bash
npm install
```

---

## Step 2. Put the code on GitHub

1. Go to [github.com/new](https://github.com/new).
2. Repository name: `carequeue`. Choose **Private** or **Public**. Do **not** tick "Add a README". Click **Create repository**.
3. Back in the terminal, inside the `carequeue` folder, run these three lines. Replace `joha786` if your GitHub username is different:

```bash
git remote add origin https://github.com/joha786/carequeue.git
git branch -M main
git push -u origin main
```

The first time, Git opens a browser window to sign in to GitHub. Approve it.

Refresh the GitHub page. You should see the code.

---

## Step 3. Create the database on Supabase

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) and click **New project**.
2. Fill in:
   - **Name:** `carequeue`
   - **Database password:** click **Generate** and save it somewhere
   - **Region:** **Singapore** (closest to Bangladesh)
3. Click **Create new project** and wait about a minute.
4. In the left menu click **SQL Editor**, then **New query**.
5. Open the file `supabase/migrations/0001_carequeue.sql` from your code folder (in VS Code or Notepad), select everything, copy it, and paste it into Supabase.
6. Click **Run**. You should see **Success. No rows returned**.

   This creates all the tables, the queue logic and the security rules. If you update the code later, you can run this file again safely.

7. Go to **Project Settings** (gear icon) > **API Keys**. Keep this tab open. You need three values in Step 4:
   - **Project URL**, like `https://abcd1234.supabase.co` (also shown under **Project Settings > Data API**)
   - **Publishable key**, starts with `sb_publishable_`
   - **Secret key**, starts with `sb_secret_` (click the eye icon to reveal it). Never share this one.

   If you only see `anon` and `service_role` keys, use `anon` as the publishable key and `service_role` as the secret key.

---

## Step 4. Create the Telegram bot (5 minutes)

1. Open Telegram and search for **@BotFather** (it has a blue tick).
2. Send `/newbot`.
3. It asks for a **name**. Send something like `CareQueue Alerts`.
4. It asks for a **username** that ends in `bot`. Send something like `carequeue_joha_bot`.
5. BotFather replies with a **token** that looks like `7123456789:AAH...`. Copy it. This is your `TELEGRAM_BOT_TOKEN`. Keep it private.
6. Make up a **webhook secret**: any long mix of letters, numbers, `_` and `-`, for example `cq_secret_8f3k2LmQ91x`. This is your `TELEGRAM_WEBHOOK_SECRET`.

Optional: in BotFather send `/setuserpic` to give the bot a logo, and `/setdescription` to add a short description.

---

## Step 5. Put the website live on Vercel

1. Go to [vercel.com/new](https://vercel.com/new). Sign in with GitHub if asked.
2. Find `carequeue` in the list and click **Import**. If you don't see it, click **Adjust GitHub App Permissions** and allow access to the repository.
3. Leave the settings as they are (Vercel detects Next.js). Open **Environment Variables** and add these one by one (Name on the left, Value on the right):

| Name | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key |
| `SUPABASE_SECRET_KEY` | Supabase secret key |
| `TELEGRAM_BOT_TOKEN` | the token from BotFather |
| `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` | your bot's username without `@`, like `carequeue_joha_bot` |
| `TELEGRAM_WEBHOOK_SECRET` | the secret you made up |
| `CRON_SECRET` | any long random text (protects the daily reminder job) |

4. Click **Deploy** and wait about 2 minutes. You will see confetti and a preview. Click **Continue to Dashboard**.
5. Copy your site address from **Domains**, for example `https://carequeue-joha.vercel.app`.

---

## Step 6. Tell each service about the others

**a. Tell the app its own address (Vercel)**

1. In your Vercel project, go to **Settings > Environment Variables**.
2. Add `NEXT_PUBLIC_SITE_URL` with your site address, like `https://carequeue-joha.vercel.app` (no `/` at the end).
3. Go to **Deployments**, click the **⋯** menu on the top deployment, and choose **Redeploy**. Wait for it to finish.

   Any time you add or change a variable that starts with `NEXT_PUBLIC_`, redeploy like this.

**b. Tell Supabase where log-in emails should go**

1. In Supabase, go to **Authentication > URL Configuration**.
2. **Site URL:** your site address.
3. Under **Redirect URLs**, click **Add URL** and add `https://carequeue-joha.vercel.app/auth/callback` (use your address).
4. For easy testing, go to **Authentication > Sign In / Providers > Email** and turn **Confirm email** off. You can sign in right after signing up. Turn it back on before real clinics use it.

**c. Connect the Telegram bot to your site**

Open this address in your browser, with your own site address and secret:

```
https://carequeue-joha.vercel.app/api/telegram/setup?key=cq_secret_8f3k2LmQ91x
```

You should see `"ok": true` and your bot's name. That's it: Telegram now sends messages from patients to your site, and your site can message them back.

---

## Step 7. Test everything

1. Open your site and click **Start free**. Create an account.
2. Set up your clinic. Keep **Fill with demo data** ticked.
3. Open **Live queue** and press **Call next patient** on a doctor. Watch the patient move.
4. On your phone, open **Settings** in the dashboard and scan the **Walk-in check-in** QR code (or open your booking link). Join a doctor's queue with your real name.
5. On the ticket page, tap **Get free alerts on Telegram**, then tap **Start** in Telegram. The bot replies with your place in line.
6. Back on the computer, call patients on that doctor until you are close. You get Telegram messages for "almost your turn", "leave now" (if you set a travel time) and "it's your turn".
7. Open **Waiting-room TV** on another screen and click **Tap to enable sound**.
8. Check **Messages** in the dashboard to see every alert that was sent.

---

## Running it on your own computer (optional)

1. In the `carequeue` folder, copy `.env.example` to a new file named `.env.local`.
2. Fill in the same values as in Vercel. Set `NEXT_PUBLIC_SITE_URL=http://localhost:3000`.
3. Run:

```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000).

Telegram messages need a public address, so test the bot on the Vercel site, not on localhost.

---

## Changing the code later

After you edit files, send the changes to GitHub. Vercel rebuilds the site automatically within about 2 minutes:

```bash
git add -A
git commit -m "Describe what you changed"
git push
```

---

## Optional extras

**Real SMS through Twilio (paid).** Without it, SMS is simulated and shown on the Messages page, while Telegram works for real. To add SMS later, set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM_NUMBER` in Vercel and redeploy.

**AI symptom summaries (Claude, paid per use).** Without a key, doctors get a free rule-based summary that flags warning symptoms. To use Claude, create a key at [platform.claude.com](https://platform.claude.com), add `ANTHROPIC_API_KEY` in Vercel and redeploy.

**Daily reminders.** Already set up. Vercel runs `/api/cron/reminders` every day at 12:00 UTC (6 PM in Dhaka) and reminds patients about tomorrow's appointments on Telegram (and SMS if Twilio is set).

---

## If something goes wrong

| Problem | What to do |
|---|---|
| `git push` asks for a password | Use the browser sign-in that pops up. If none appears, install [GitHub CLI](https://cli.github.com) and run `gh auth login`, then push again. |
| Vercel build fails | Open the failed deployment and read the red line in **Build Logs**. Most often an environment variable is missing or misspelled. Fix it and redeploy. |
| Sign-up says "check your email" but nothing arrives | Turn off **Confirm email** in Supabase (Step 6b). Supabase's free email sender only sends a few emails per hour. |
| The email link opens `localhost` | Set **Site URL** in Supabase to your Vercel address (Step 6b). |
| No Telegram button on the ticket page | `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` is missing, or you didn't redeploy after adding it. |
| The bot doesn't reply | Open the setup address from Step 6c again and check it says `"ok": true`. If it says "Wrong key", the `key=` part must match `TELEGRAM_WEBHOOK_SECRET` exactly. |
| The queue doesn't update live | Run the SQL file again in Supabase (Step 3). The last part turns on live updates. |
| "SUPABASE_SECRET_KEY is not set" in Vercel logs | Add the secret key in Vercel and redeploy. |
| "That link is taken" during clinic setup | Pick a different clinic link. |

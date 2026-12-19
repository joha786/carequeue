# CareQueue

**Smart clinic appointments and live queues.** Booked and walk-in patients share one fair queue, wait times are predicted from each doctor's real pace, and patients get an SMS telling them exactly when to leave home.

Built with Next.js 16, TypeScript, Tailwind CSS 4 and Supabase (Postgres, Auth, Realtime, Row Level Security). Deploys on Vercel.

**Live demo:** [carequeue-wine.vercel.app](https://carequeue-wine.vercel.app) · **Author:** [Md. Joha Mondal](https://www.linkedin.com/in/md-joha-mondal)

> Demo project for a portfolio. It is not a certified medical system.

## What it does

| For | Feature |
|---|---|
| Patients | Book a slot online or scan a QR code at the door to join today's queue. No app or account. |
| Patients | A live tracking page with position, predicted wait, "now serving", and a "leave now" countdown based on their travel time. |
| Patients | Free Telegram alerts (one tap from the ticket page) plus optional SMS: confirmation, almost your turn, your turn, leave now, doctor running late, day-before reminder. |
| Reception | A live board per doctor: call next, start, finish, recall, mark no-show, move to another doctor, set priority, add patients at the desk. |
| Doctors | A focused room view with the current patient, an AI pre-visit summary with red flags, and visit history. |
| Waiting room | A TV screen with big token numbers, up-next list, chime and voice announcement. |
| Admins | Doctors and weekly hours, team members and roles, analytics (visits, waits, busiest hours, no-shows), QR codes to print. |

## What makes it smarter than a typical queue system

- **One queue for appointments and walk-ins.** Booked patients keep their slot time and walk-ins fill the gaps (`queue_for_doctor` in SQL).
- **Wait prediction that learns.** Each finished visit updates the doctor's average consultation time with an exponentially weighted average (`on_visit_finished` trigger).
- **"Leave now" alerts.** Patients say how far away they are, and the app texts them when the predicted wait drops below their travel time plus five minutes.
- **Automatic delay broadcast.** When predicted times slip 15+ minutes past booked slots, waiting and upcoming patients get a new time.
- **No-show risk score.** Calculated at booking from the patient's history and booking pattern, shown to reception.
- **Fair, audited priority.** Seniors and young children are prioritised automatically; every priority change and status change is logged (`visit_events`).
- **AI triage note.** Claude turns the patient's own words into a short summary, urgency level and red flags, with a rule-based fallback when no API key is set.

## Architecture

```
Browser (Next.js pages)
  ├─ Staff dashboard ── Supabase JS (signed in) ──> Postgres with Row Level Security
  │                    └─ Realtime subscriptions <─┘   (visits, doctors, notifications)
  ├─ Patient pages ──── Supabase RPC (no sign-in) ─> SECURITY DEFINER functions only
  └─ Next.js API routes (Vercel)
       ├─ /api/notify          recompute a doctor's queue, send due alerts (Telegram, Twilio)
       ├─ /api/notify/ticket   booking or walk-in confirmation
       ├─ /api/telegram/*      bot webhook (/start, /status, /stop) and one-click setup
       ├─ /api/ai/summary      Claude triage note
       └─ /api/cron/reminders  daily reminders (Vercel Cron)
```

Patients never read tables directly. They only call narrow database functions such as `book_visit`, `join_walkin` and `get_ticket`, using an unguessable ticket code. Staff can only see their own clinic's data.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in your Supabase URL and keys
npm run dev
```

Run `supabase/migrations/0001_carequeue.sql` once in the Supabase SQL Editor first. Full steps: [DEPLOY.md](DEPLOY.md).

## Project structure

```
src/app/               pages and API routes
  page.tsx             landing page
  (auth)/              sign in and sign up
  onboarding/          create a clinic (with optional demo data)
  dashboard/           overview, live queue, doctor room, doctors, analytics, messages, settings
  c/[slug]/            public booking and walk-in page
  t/[code]/            patient's live ticket
  display/[slug]/      waiting-room TV
  api/                 notify, telegram, ai/summary, cron/reminders
src/components/        UI kit, dashboard and public components
src/lib/               Supabase clients, types, queue helpers, SMS and triage
supabase/migrations/   database schema, functions, security policies
```

## Author

Designed and built by **Md. Joha Mondal**, Computer Science & Engineering student at American International University-Bangladesh (AIUB), Dhaka.

- LinkedIn: [md-joha-mondal](https://www.linkedin.com/in/md-joha-mondal)
- GitHub: [@joha786](https://github.com/joha786)
- Email: [johasm786@gmail.com](mailto:johasm786@gmail.com)

## License

Copyright © 2026 Md. Joha Mondal. All rights reserved. The code is public for viewing only; you may not copy, modify, redistribute or deploy it without written permission. See [LICENSE](LICENSE).

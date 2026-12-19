import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Brain, Database, Layers, MessageCircle, ShieldCheck, Zap } from "lucide-react";
import { Logo } from "@/components/logo";
import { AuthorLinks, SiteFooter } from "@/components/site-footer";
import { buttonClass } from "@/components/ui/button";
import { AUTHOR, SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "About & credits",
  description: `About ${SITE.name}, who built it, the technology behind it, privacy and license.`,
};

const stack = [
  { icon: Layers, name: "Next.js 16 & React 19", text: "App Router, TypeScript, Tailwind CSS 4, deployed on Vercel" },
  { icon: Database, name: "Supabase", text: "Postgres, Auth, Realtime subscriptions and Row Level Security" },
  { icon: Zap, name: "Queue engine in SQL", text: "Fair ordering, learned consult times and delay detection as Postgres functions" },
  { icon: MessageCircle, name: "Telegram Bot API", text: "Free patient alerts, with optional SMS through Twilio" },
  { icon: Brain, name: "Claude API", text: "Optional pre-visit symptom summaries, with a rule-based fallback" },
  { icon: ShieldCheck, name: "Security", text: "Patients use narrow database functions; staff only see their own clinic" },
];

export default function About() {
  return (
    <div className="min-h-dvh bg-mesh">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <Link href="/signup" className={buttonClass("dark")}>Start free</Link>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-20 sm:px-8">
        <section className="py-12">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">About</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-extrabold sm:text-5xl">A clinic queue that respects patients&apos; time</h1>
          <p className="mt-5 max-w-2xl text-lg text-slate-600">
            {SITE.name} replaces crowded waiting rooms with one live queue for booked and walk-in patients. It learns how long each doctor
            really takes, predicts every patient&apos;s wait, and messages them when it is time to leave home.
          </p>
        </section>

        <section className="grid gap-6 rounded-3xl border border-slate-200 bg-white p-8 shadow-soft md:grid-cols-[auto_1fr] md:items-center">
          <div className="grid h-24 w-24 place-items-center rounded-3xl bg-gradient-to-br from-brand-400 to-brand-700 font-display text-4xl font-extrabold text-white shadow-lg shadow-brand-600/30">
            {AUTHOR.name.slice(0, 1)}
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-slate-400">Designed &amp; built by</p>
            <h2 className="mt-1 text-2xl font-bold">{AUTHOR.name}</h2>
            <p className="text-slate-600">{AUTHOR.role}{AUTHOR.location ? ` · ${AUTHOR.location}` : ""}</p>
            <p className="mt-3 max-w-2xl text-sm text-slate-600">
              I designed and built {SITE.name} end to end: product design, the user interface, the queue engine in Postgres, real-time updates,
              the Telegram bot and deployment. The source code is on GitHub.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <AuthorLinks className="-ml-2" />
              <a href={SITE.repo} target="_blank" rel="noreferrer" className={buttonClass("outline", "sm")}>View source <ArrowRight className="h-3.5 w-3.5" /></a>
            </div>
          </div>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl font-bold">Built with</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {stack.map(({ icon: Icon, name, text }) => (
              <div key={name} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
                <Icon className="h-5 w-5 text-brand-600" />
                <p className="mt-3 font-semibold">{name}</p>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="privacy" className="mt-14 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
            <h2 className="text-lg font-bold">Privacy</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-600">
              <li>Patients share only a name, phone number, optional age and an optional reason for the visit.</li>
              <li>Each clinic&apos;s data is visible only to that clinic&apos;s staff, enforced in the database.</li>
              <li>Ticket links use random codes, and patients can cancel or stop Telegram alerts at any time.</li>
              <li>No ads, no tracking cookies and no selling of data.</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <h2 className="text-lg font-bold text-amber-900">Medical disclaimer</h2>
            <p className="mt-3 text-sm text-amber-900/80">
              {SITE.name} is a portfolio project for managing appointments and queues. It is not a certified medical device and does not give
              medical advice. Symptom summaries are a convenience for doctors and must always be checked clinically. In an emergency, contact
              your local emergency number.
            </p>
          </div>
        </section>

        <section className="mt-14 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-soft">
          <h2 className="text-lg font-bold text-slate-900">License &amp; credits</h2>
          <p className="mt-3">
            Copyright © {SITE.year} {AUTHOR.name}. All rights reserved. The source code is public for viewing only and may not be copied, modified, redistributed or deployed without written permission; see the LICENSE file in the{" "}
            <a href={SITE.repo} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 hover:underline">repository</a>.
            The {SITE.name} name and logo belong to {AUTHOR.name}.
          </p>
          <p className="mt-2">Icons by Lucide. Fonts: Inter and Plus Jakarta Sans (SIL Open Font License).</p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

import Link from "next/link";
import {
  Activity, ArrowRight, BellRing, Brain, CalendarClock, Car, CheckCircle2, Clock, Monitor, QrCode,
  ShieldCheck, Siren, Smartphone, Sparkles, Timer, TrendingUp, Users, X,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui/button";

const features = [
  { icon: Users, title: "One queue for everyone", text: "Booked and walk-in patients share one fair line. Walk-ins fill the gaps between appointments automatically." },
  { icon: Brain, title: "Wait times that learn", text: "Each doctor's real consultation pace is learned from every visit, so estimates get sharper every day." },
  { icon: Car, title: "\u201cLeave now\u201d alerts", text: "Patients tell us how far away they are. We text them when it is time to leave, not just when it is their turn." },
  { icon: Siren, title: "Automatic delay notices", text: "When a doctor runs late, every waiting patient gets an updated time without the front desk lifting a finger." },
  { icon: ShieldCheck, title: "Fair priority, fully audited", text: "Seniors, young children and urgent cases move up, and every jump in the line is logged with a reason." },
  { icon: Sparkles, title: "AI pre-visit summary", text: "Symptoms typed by the patient become a short triage note with red flags for the doctor before they walk in." },
  { icon: Monitor, title: "Waiting-room TV", text: "Any browser becomes a live display of who is being seen and who is next, with a soft chime on every call." },
  { icon: TrendingUp, title: "Clinic analytics", text: "Busiest hours, average waits, no-show rates and doctor throughput, updated live." },
];

const compare = [
  ["Appointments and walk-ins in one queue", false, true],
  ["Wait time learned per doctor", false, true],
  ["\u201cLeave now\u201d alerts using travel time", false, true],
  ["Automatic delay broadcast", false, true],
  ["No-show risk score", false, true],
  ["AI symptom summary for the doctor", false, true],
  ["Patients need no app", true, true],
  ["Self-serve setup in minutes", false, true],
] as const;

export default function Home() {
  return (
    <div className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-mesh" />
      <div className="absolute inset-0 -z-10 bg-grid [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />

      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
          <a href="#features" className="hover:text-slate-900">Features</a>
          <a href="#how" className="hover:text-slate-900">How it works</a>
          <a href="#compare" className="hover:text-slate-900">Why CareQueue</a>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className={buttonClass("ghost", "md")}>Sign in</Link>
          <Link href="/signup" className={buttonClass("dark", "md")}>Start free</Link>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-10 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-16">
        <div className="animate-fade-up">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/80 px-3 py-1 text-xs font-semibold text-brand-700 shadow-sm">
            <Activity className="h-3.5 w-3.5" /> Live queues, predicted waits, zero crowded waiting rooms
          </span>
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] text-slate-900 sm:text-6xl">
            Patients arrive <span className="bg-gradient-to-r from-brand-600 to-teal-400 bg-clip-text text-transparent">right on time.</span>
            <br />Not an hour early.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">
            CareQueue runs your clinic&apos;s appointments and walk-ins as one smart, live queue. It learns how fast each doctor really works
            and texts patients exactly when to leave home.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/signup" className={buttonClass("primary", "lg")}>
              Set up your clinic <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#how" className={buttonClass("outline", "lg")}>See how it works</a>
          </div>
          <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-slate-500">
            {["No app for patients", "SMS and WhatsApp alerts", "Free to start"].map((t) => (
              <span key={t} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-brand-600" />{t}</span>
            ))}
          </div>
        </div>

        {/* Product preview */}
        <div className="relative animate-fade-up [animation-delay:150ms]">
          <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-brand-200/50 via-white/0 to-indigo-200/40 blur-2xl" />
          <div className="glass rounded-3xl p-5 shadow-lift">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Now serving</p>
                <p className="font-display text-5xl font-extrabold text-brand-700">A-14</p>
              </div>
              <div className="rounded-2xl bg-brand-600 px-4 py-3 text-right text-white shadow-lg shadow-brand-600/30">
                <p className="text-xs opacity-80">Dr. Nusrat Jahan</p>
                <p className="text-sm font-semibold">Room 3 · Cardiology</p>
              </div>
            </div>
            <div className="mt-5 space-y-2.5">
              {[
                { t: "A-15", n: "Rafiq H.", eta: "4 min", tag: "Walk-in" },
                { t: "A-16", n: "Sadia K.", eta: "16 min", tag: "Booked 10:30" },
                { t: "A-17", n: "Abdul M.", eta: "27 min", tag: "Senior", pri: true },
              ].map((r, i) => (
                <div key={r.t} className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-sm" style={{ animationDelay: `${300 + i * 120}ms` }}>
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-12 place-items-center rounded-xl bg-slate-900 font-mono text-sm font-bold text-white">{r.t}</span>
                    <div>
                      <p className="text-sm font-semibold">{r.n}</p>
                      <p className={`text-xs ${r.pri ? "text-amber-600" : "text-slate-500"}`}>{r.tag}</p>
                    </div>
                  </div>
                  <span className="flex items-center gap-1 text-sm font-semibold text-slate-700"><Clock className="h-4 w-4 text-slate-400" />{r.eta}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="absolute -bottom-8 -left-6 w-64 animate-float rounded-2xl border border-slate-100 bg-white p-4 shadow-lift">
            <div className="flex items-center gap-2 text-xs font-semibold text-brand-700"><Smartphone className="h-4 w-4" /> SMS · just now</div>
            <p className="mt-2 text-sm text-slate-700">Leave now for City Care. You&apos;re 3rd in line, about 18 min. Track live: carequeue.app/t/8f2a</p>
          </div>
          <div className="absolute -right-4 -top-6 hidden rounded-2xl border border-amber-100 bg-white px-4 py-3 shadow-lift sm:block">
            <p className="flex items-center gap-2 text-xs font-semibold text-amber-600"><BellRing className="h-4 w-4" /> Delay detected</p>
            <p className="mt-0.5 text-sm text-slate-700">12 patients updated automatically</p>
          </div>
        </div>
      </section>

      {/* Logos / numbers */}
      <section className="border-y border-slate-200/70 bg-white/60 backdrop-blur">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-5 py-10 sm:px-8 md:grid-cols-4">
          {[
            ["Live", "queue updates in under a second"],
            ["1 tap", "walk-in check-in by QR code"],
            ["0 apps", "for patients to install"],
            ["Per doctor", "wait prediction that learns"],
          ].map(([a, b]) => (
            <div key={a}>
              <p className="font-display text-2xl font-bold text-slate-900">{a}</p>
              <p className="text-sm text-slate-500">{b}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-5 py-24 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">Features</p>
          <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Everything a busy clinic needs, and the things others forgot</h2>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="group rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft transition hover:-translate-y-1 hover:shadow-lift">
              <span className="inline-flex rounded-xl bg-brand-50 p-2.5 text-brand-700 transition group-hover:bg-brand-600 group-hover:text-white">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="bg-slate-950 py-24 text-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-300">How it works</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-bold sm:text-4xl">From booking to &ldquo;you&apos;re next&rdquo; in four steps</h2>
          <div className="mt-14 grid gap-6 md:grid-cols-4">
            {[
              { icon: CalendarClock, t: "Book or walk in", d: "Patients book a slot online or scan the QR code at the door. No app, no account." },
              { icon: Timer, t: "Smart line", d: "Bookings keep their slot time, walk-ins fill the gaps, urgent cases go first." },
              { icon: BellRing, t: "Timely alerts", d: "SMS when it is time to leave, when they are 3 away, and when it is their turn." },
              { icon: QrCode, t: "Seen on time", d: "Reception and doctors call patients with one tap. The TV and phones update live." },
            ].map(({ icon: Icon, t, d }, i) => (
              <div key={t} className="relative rounded-2xl border border-white/10 bg-white/5 p-6">
                <span className="absolute right-5 top-5 font-display text-5xl font-extrabold text-white/5">{i + 1}</span>
                <Icon className="h-6 w-6 text-brand-300" />
                <h3 className="mt-4 font-semibold">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Comparison */}
      <section id="compare" className="mx-auto max-w-5xl px-5 py-24 sm:px-8">
        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">Why CareQueue</p>
          <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Built to beat the usual queue system</h2>
          <p className="mx-auto mt-4 max-w-2xl text-slate-600">Typical tools hand out tickets and send a text. CareQueue predicts, adapts and keeps patients informed on its own.</p>
        </div>
        <div className="mt-12 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-soft">
          <div className="grid grid-cols-[1fr_120px_120px] bg-slate-50 px-6 py-4 text-sm font-semibold text-slate-600">
            <span>Capability</span><span className="text-center">Typical tools</span><span className="text-center text-brand-700">CareQueue</span>
          </div>
          {compare.map(([label, a, b]) => (
            <div key={label} className="grid grid-cols-[1fr_120px_120px] items-center border-t border-slate-100 px-6 py-4 text-sm">
              <span className="text-slate-700">{label}</span>
              <span className="flex justify-center">{a ? <CheckCircle2 className="h-5 w-5 text-slate-400" /> : <X className="h-5 w-5 text-slate-300" />}</span>
              <span className="flex justify-center">{b && <CheckCircle2 className="h-5 w-5 text-brand-600" />}</span>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-5 pb-24 sm:px-8">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-600 to-brand-800 px-8 py-16 text-center text-white shadow-lift sm:px-16">
          <div className="absolute inset-0 bg-grid opacity-20" />
          <h2 className="relative text-3xl font-bold sm:text-4xl">Give your patients their time back</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-brand-100">Create your clinic, add your doctors and share your booking link. It takes about five minutes.</p>
          <Link href="/signup" className={buttonClass("outline", "lg", "relative mt-8 border-white bg-white text-brand-800 hover:bg-brand-50")}>
            Create your clinic <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-slate-500 sm:flex-row sm:px-8">
          <Logo />
          <p>Built with Next.js and Supabase. A demo project, not a certified medical device.</p>
        </div>
      </footer>
    </div>
  );
}

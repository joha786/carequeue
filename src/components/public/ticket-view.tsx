"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, BellRing, CalendarDays, Car, CheckCircle2, Clock, DoorOpen, MapPin, PartyPopper, Phone, Share2, Users, XCircle } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { CreditLine } from "@/components/site-footer";
import { TELEGRAM_BOT_USERNAME } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, Spinner } from "@/components/ui/card";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Ticket } from "@/lib/types";
import { cn, errorMessage, fmtDate, fmtTime, minutesLabel, todayIn } from "@/lib/utils";

const TRAVEL = [0, 10, 20, 30, 45, 60];

function Ring({ value, color, children }: { value: number; color: string; children: React.ReactNode }) {
  const r = 52, c = 2 * Math.PI * r;
  return (
    <div className="relative h-36 w-36">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="#e2e8f0" strokeWidth="8" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(Math.max(value, 0.04), 1))} className="transition-all duration-700" />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function TicketView({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [t, setT] = useState<Ticket | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const prevStatus = useRef<string | null>(null);
  const [startPos, setStartPos] = useState<number | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabaseBrowser().rpc("get_ticket", { p_code: code });
    setT((data as Ticket) ?? null);
  }, [code]);

  useEffect(() => {
    load();
    const iv = setInterval(load, 10000);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", onVis); };
  }, [load]);

  useEffect(() => {
    if (!t) return;
    if (t.position) setStartPos((s) => s ?? t.position);
    if (prevStatus.current && prevStatus.current !== "called" && t.status === "called") {
      navigator.vibrate?.([300, 150, 300, 150, 600]);
      try {
        const ctx = new AudioContext(); const o = ctx.createOscillator(); const g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination); o.frequency.value = 880; g.gain.setValueAtTime(0.2, ctx.currentTime);
        o.start(); o.stop(ctx.currentTime + 0.6);
      } catch { /* sound is optional */ }
      if ("Notification" in window && Notification.permission === "granted") new Notification("It's your turn", { body: `Please go to ${t.doctor.room ? `room ${t.doctor.room}` : t.doctor.name}` });
    }
    prevStatus.current = t.status;
  }, [t]);

  if (t === undefined) return <Spinner label="Loading your ticket" />;
  if (t === null) return <EmptyState icon={<XCircle className="h-5 w-5" />} title="Ticket not found">The link may be wrong or the visit was removed.</EmptyState>;

  const tz = t.clinic.timezone;
  const isToday = t.visit_date === todayIn(tz);
  const active = t.status === "waiting" || t.status === "booked";
  const progress = t.position && startPos ? 1 - (t.position - 1) / Math.max(startPos, 1) : 0.05;
  const leaveIn = t.eta_min != null && t.travel_min != null ? t.eta_min - t.travel_min - 5 : null;

  async function act(fn: () => PromiseLike<{ error: unknown }>, ok: string) {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) return toast.error(errorMessage(error));
    toast.success(ok);
    load();
  }

  return (
    <div className="min-h-dvh bg-slate-50 pb-12">
      <div className="relative overflow-hidden pb-24 pt-6 text-white" style={{ background: `linear-gradient(140deg, ${t.doctor.color}, #0f172a)` }}>
        <div className="absolute inset-0 bg-grid opacity-10 invert" />
        <div className="relative mx-auto flex max-w-md items-center justify-between px-5">
          <span className="flex items-center gap-2 text-sm font-medium text-white/80"><LogoMark className="h-6 w-6" />{t.clinic.name}</span>
          <button className="rounded-lg p-2 text-white/80 hover:bg-white/10" onClick={() => {
            if (navigator.share) navigator.share({ title: "My clinic ticket", url: window.location.href.split("?")[0] });
            else { navigator.clipboard.writeText(window.location.href.split("?")[0]!); toast.success("Link copied"); }
          }}><Share2 className="h-5 w-5" /></button>
        </div>
        <div className="relative mx-auto mt-8 max-w-md px-5 text-center">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-white/70">Your token</p>
          <p className="mt-1 font-mono text-7xl font-extrabold tracking-tight">{String(t.token).padStart(2, "0")}</p>
          <p className="mt-2 text-white/80">{t.patient_name} · {t.doctor.name}</p>
        </div>
      </div>

      <div className="relative mx-auto -mt-16 max-w-md space-y-4 px-5">
        {t.status === "called" || t.status === "in_consult" ? (
          <Card className="animate-fade-up overflow-hidden p-6 text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-600 text-white animate-pulse-ring"><DoorOpen className="h-8 w-8" /></div>
            <h1 className="mt-4 text-2xl font-bold">{t.status === "called" ? "It's your turn!" : "You're with the doctor"}</h1>
            <p className="mt-1 text-slate-600">{t.status === "called" ? `Please go to ${t.doctor.room ? `Room ${t.doctor.room}` : t.doctor.name} now.` : "We hope you feel better soon."}</p>
          </Card>
        ) : t.status === "done" ? (
          <Card className="p-6 text-center"><PartyPopper className="mx-auto h-10 w-10 text-brand-600" /><h1 className="mt-3 text-xl font-bold">Visit complete</h1><p className="mt-1 text-slate-600">Thank you for visiting {t.clinic.name}.</p></Card>
        ) : t.status === "cancelled" || t.status === "no_show" ? (
          <Card className="p-6 text-center"><XCircle className="mx-auto h-10 w-10 text-slate-400" /><h1 className="mt-3 text-xl font-bold">{t.status === "cancelled" ? "Visit cancelled" : "Marked as missed"}</h1>
            <Link href={`/c/${t.clinic.slug}`} className="mt-4 inline-block font-semibold text-brand-700">Book again</Link></Card>
        ) : t.status === "booked" ? (
          <Card className="p-6">
            <div className="flex items-start gap-4">
              <span className="rounded-2xl bg-brand-50 p-3 text-brand-700"><CalendarDays className="h-6 w-6" /></span>
              <div>
                <p className="text-sm text-slate-500">Appointment</p>
                <p className="text-xl font-bold">{fmtDate(t.visit_date)} · {fmtTime(t.scheduled_at, tz)}</p>
                {isToday && t.delay_min >= 10 && <p className="mt-1 text-sm font-medium text-amber-700">Running about {t.delay_min} min late today</p>}
              </div>
            </div>
            {isToday ? (
              <Button className="mt-5 w-full" size="lg" loading={busy} onClick={() => act(() => supabaseBrowser().rpc("check_in", { p_code: code }), "You're checked in")}>
                <CheckCircle2 className="h-5 w-5" />I&apos;ve arrived, check me in
              </Button>
            ) : (
              <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">On the day, open this page and tap &ldquo;I&apos;ve arrived&rdquo;. We&apos;ll text you a reminder.</p>
            )}
          </Card>
        ) : (
          <Card className="p-6">
            <div className="flex items-center gap-6">
              <Ring value={progress} color={t.doctor.color}>
                <div><p className="text-3xl font-extrabold">{t.ahead}</p><p className="text-xs text-slate-500">ahead of you</p></div>
              </Ring>
              <div className="flex-1 space-y-3">
                <div><p className="flex items-center gap-1.5 text-xs font-medium text-slate-500"><Clock className="h-3.5 w-3.5" />Estimated wait</p><p className="text-2xl font-bold">{minutesLabel(t.eta_min)}</p></div>
                <div><p className="flex items-center gap-1.5 text-xs font-medium text-slate-500"><Users className="h-3.5 w-3.5" />Now serving</p><p className="text-lg font-semibold">{t.now_serving ? `Token ${t.now_serving}` : "Starting soon"}</p></div>
              </div>
            </div>
            {t.doctor.status === "on_break" && <p className="mt-4 flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800"><AlertTriangle className="h-4 w-4" />The doctor is on a short break. Your estimate includes it.</p>}
            <p className="mt-4 text-xs text-slate-500">Estimate based on {t.doctor.name}&apos;s real pace today: about {Number(t.doctor.avg_consult_min).toFixed(0)} min per patient. Updates live.</p>
          </Card>
        )}

        {active && TELEGRAM_BOT_USERNAME && (
          t.telegram_linked ? (
            <div className="flex items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
              <TelegramIcon className="h-8 w-8 shrink-0" />
              <p><b>Telegram alerts are on.</b> We&apos;ll message you there. Send /status to the bot any time.</p>
            </div>
          ) : (
            <div className="space-y-2">
              <a href={`https://t.me/${TELEGRAM_BOT_USERNAME}?start=${code}`} target="_blank" rel="noreferrer"
                className="flex items-center gap-4 rounded-2xl bg-[#229ED9] p-4 text-white shadow-lg shadow-sky-500/20 transition hover:brightness-105">
                <TelegramIcon className="h-10 w-10 shrink-0" white />
                <span className="flex-1">
                  <span className="block font-semibold">Get free alerts on Telegram</span>
                  <span className="block text-sm text-white/85">Open the bot and tap Start. We&apos;ll message you when it&apos;s almost your turn.</span>
                </span>
              </a>
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
                <span>Bot didn&apos;t link? Send this code to <b>@{TELEGRAM_BOT_USERNAME}</b>:</span>
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-900">{code}</code>
                <button type="button" className="font-semibold text-sky-700 hover:underline"
                  onClick={() => navigator.clipboard?.writeText(code).then(() => toast.success("Code copied. Paste it in the bot chat."), () => toast.error("Couldn't copy. Please type the code."))}>
                  Copy
                </button>
              </div>
            </div>
          )
        )}

        {active && (
          <Card className="p-5">
            <p className="flex items-center gap-2 font-semibold"><Car className="h-4 w-4 text-brand-600" />How far away are you?</p>
            <p className="mt-1 text-sm text-slate-500">We&apos;ll text you when it&apos;s time to leave so you arrive just in time.</p>
            <div className="mt-3 grid grid-cols-6 gap-1.5">
              {TRAVEL.map((m) => (
                <button key={m} disabled={busy} onClick={() => act(() => supabaseBrowser().rpc("set_travel_time", { p_code: code, p_minutes: m }), m === 0 ? "Got it, you're here" : `We'll alert you ${m + 5} min before your turn`)}
                  className={cn("rounded-xl border py-2 text-sm font-semibold transition", t.travel_min === m ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 bg-white hover:border-brand-300")}>
                  {m === 0 ? "Here" : `${m}m`}
                </button>
              ))}
            </div>
            {t.status === "waiting" && leaveIn != null && t.travel_min! > 0 && (
              <p className={cn("mt-3 flex items-center gap-2 rounded-xl p-3 text-sm font-medium", leaveIn <= 0 ? "bg-rose-50 text-rose-700" : "bg-brand-50 text-brand-800")}>
                <BellRing className="h-4 w-4" />{leaveIn <= 0 ? "Leave now to arrive on time." : `Leave in about ${minutesLabel(leaveIn)}.`}
              </p>
            )}
            {"Notification" in (typeof window !== "undefined" ? window : {}) && (
              <button className="mt-3 text-xs font-semibold text-brand-700" onClick={() => Notification.requestPermission().then((p) => p === "granted" && toast.success("We'll also notify you on this device"))}>
                Also notify me on this phone
              </button>
            )}
          </Card>
        )}

        <Card className="divide-y divide-slate-100">
          <div className="flex items-center gap-3 p-4">
            <span className="grid h-10 w-10 place-items-center rounded-xl font-bold text-white" style={{ background: t.doctor.color }}>{t.doctor.name.replace(/^Dr\.?\s*/i, "")[0]}</span>
            <div><p className="font-semibold">{t.doctor.name}</p><p className="text-sm text-slate-500">{t.doctor.specialty}{t.doctor.room ? ` · Room ${t.doctor.room}` : ""}</p></div>
          </div>
          {t.clinic.address && <p className="flex items-center gap-2 p-4 text-sm text-slate-600"><MapPin className="h-4 w-4 text-slate-400" />{t.clinic.address}</p>}
          {t.clinic.phone && <a href={`tel:${t.clinic.phone}`} className="flex items-center gap-2 p-4 text-sm text-slate-600 hover:text-slate-900"><Phone className="h-4 w-4 text-slate-400" />{t.clinic.phone}</a>}
        </Card>

        {active && (
          <button className="w-full py-2 text-sm font-medium text-rose-600 hover:text-rose-700" disabled={busy}
            onClick={() => { if (confirm("Cancel your visit?")) act(() => supabaseBrowser().rpc("cancel_ticket", { p_code: code }), "Visit cancelled"); }}>
            Cancel my visit
          </button>
        )}
        <p className="text-center text-xs text-slate-400">Keep this page open or bookmark it. It updates on its own.</p>
        <CreditLine />
      </div>
    </div>
  );
}

function TelegramIcon({ className, white }: { className?: string; white?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="24" fill={white ? "#ffffff" : "#229ED9"} />
      <path fill={white ? "#229ED9" : "#ffffff"} d="M10.9 23.4c7-3 11.6-5 14-6 6.7-2.8 8-3.3 9-3.3.2 0 .7 0 1 .3.3.2.3.5.4.7v.9c-.4 4-2 13.6-2.9 18.1-.4 1.9-1.1 2.5-1.8 2.6-1.5.1-2.7-1-4.2-2-2.3-1.5-3.6-2.4-5.8-3.9-2.6-1.7-.9-2.6.6-4.1.4-.4 7-6.4 7.1-7 0-.1 0-.3-.1-.4-.2-.1-.4 0-.5 0-.2 0-3.9 2.5-11 7.3-1 .7-2 1.1-2.8 1-.9 0-2.7-.5-4-.9-1.6-.5-2.9-.8-2.8-1.7.1-.5.7-.9 1.8-1.4z" />
    </svg>
  );
}

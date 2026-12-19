"use client";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Clock, Coffee, Volume2, VolumeX } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { AUTHOR, SITE } from "@/lib/site";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { DisplayData } from "@/lib/types";
import { cn, minutesLabel } from "@/lib/utils";

export function DisplayBoard({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [data, setData] = useState<DisplayData | null | undefined>(undefined);
  const [now, setNow] = useState<Date | null>(null);
  const [sound, setSound] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const last = useRef<Record<string, number | undefined>>({});

  const announce = useCallback((token: number, doctor: string, room: string | null) => {
    if (!sound) return;
    try {
      const ctx = new AudioContext();
      [660, 880].forEach((f, i) => {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0.18, ctx.currentTime + i * 0.35); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.35 + 0.5);
        o.start(ctx.currentTime + i * 0.35); o.stop(ctx.currentTime + i * 0.35 + 0.5);
      });
      setTimeout(() => {
        const u = new SpeechSynthesisUtterance(`Token number ${token}, please go to ${room ? `room ${room}` : doctor}.`);
        u.rate = 0.9; speechSynthesis.speak(u);
      }, 900);
    } catch { /* audio optional */ }
  }, [sound]);

  const load = useCallback(async () => {
    const { data } = await supabaseBrowser().rpc("get_display", { p_slug: slug });
    const d = (data as DisplayData) ?? null;
    if (d) {
      d.doctors.forEach((doc) => {
        const tok = doc.serving?.token;
        if (tok && last.current[doc.id] !== undefined && last.current[doc.id] !== tok) {
          setFlash(doc.id); setTimeout(() => setFlash(null), 6000);
          announce(tok, doc.name, doc.room);
        }
        last.current[doc.id] = tok ?? last.current[doc.id] ?? 0;
      });
    }
    setData(d);
  }, [slug, announce]);

  useEffect(() => {
    setOrigin(window.location.origin);
    load();
    const iv = setInterval(load, 5000);
    const clock = setInterval(() => setNow(new Date()), 1000);
    setNow(new Date());
    return () => { clearInterval(iv); clearInterval(clock); };
  }, [load]);

  if (data === undefined) return <div className="min-h-dvh bg-slate-950" />;
  if (data === null) return <div className="grid min-h-dvh place-items-center bg-slate-950 text-white">Clinic not found</div>;

  const tz = data.clinic.timezone;
  const cols = data.doctors.length <= 1 ? "grid-cols-1" : data.doctors.length === 2 ? "lg:grid-cols-2" : data.doctors.length <= 4 ? "lg:grid-cols-2" : "lg:grid-cols-3";

  return (
    <div className="relative min-h-dvh overflow-hidden bg-slate-950 text-white">
      <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_10%_0%,rgba(39,188,170,0.22),transparent),radial-gradient(50%_40%_at_100%_100%,rgba(99,102,241,0.18),transparent)]" />
      <header className="relative flex items-center justify-between px-8 py-6">
        <div className="flex items-center gap-4">
          <LogoMark className="h-12 w-12" />
          <div><h1 className="text-3xl font-bold">{data.clinic.name}</h1><p className="text-slate-400">Please wait for your token to be called</p></div>
        </div>
        <div className="flex items-center gap-6">
          <button onClick={() => setSound(!sound)} className={cn("flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium", sound ? "bg-white/10 text-white" : "bg-amber-500 text-slate-950")}>
            {sound ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}{sound ? "Sound on" : "Tap to enable sound"}
          </button>
          <div className="text-right">
            <p className="font-mono text-4xl font-bold tabular-nums">{now ? new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(now) : ""}</p>
            <p className="text-sm text-slate-400">{now ? new Intl.DateTimeFormat("en-US", { weekday: "long", day: "numeric", month: "long", timeZone: tz }).format(now) : ""}</p>
          </div>
        </div>
      </header>

      <main className={cn("relative grid gap-6 px-8 pb-28", cols)}>
        {data.doctors.map((d) => (
          <section key={d.id} className={cn("overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur transition", flash === d.id && "ring-4 ring-brand-400")}>
            <div className="flex items-center justify-between px-7 py-5" style={{ background: `linear-gradient(90deg, ${d.color}40, transparent)` }}>
              <div>
                <p className="text-2xl font-bold">{d.name}</p>
                <p className="text-slate-300">{d.specialty}</p>
              </div>
              {d.room && <div className="rounded-2xl bg-white/10 px-5 py-2 text-center"><p className="text-xs uppercase tracking-wider text-slate-300">Room</p><p className="text-3xl font-bold">{d.room}</p></div>}
            </div>
            <div className="grid grid-cols-[1.2fr_1fr] gap-6 p-7">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">Now serving</p>
                {d.status === "on_break" ? (
                  <p className="mt-4 flex items-center gap-3 text-3xl font-semibold text-amber-300"><Coffee className="h-8 w-8" />Short break</p>
                ) : d.serving ? (
                  <p className={cn("mt-2 font-mono text-[9rem] font-extrabold leading-none tracking-tight", flash === d.id && "animate-pulse")} style={{ color: d.color === "#0d9488" ? "#5eead4" : undefined }}>
                    {String(d.serving.token).padStart(2, "0")}
                  </p>
                ) : (
                  <p className="mt-4 text-3xl font-semibold text-slate-500">{d.status === "off" ? "Not available" : "Please wait"}</p>
                )}
              </div>
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">Up next</p>
                <ul className="mt-3 space-y-2">
                  {d.next.length === 0 && <li className="text-slate-500">No one waiting</li>}
                  {d.next.slice(0, 4).map((n, i) => (
                    <li key={n.token} className={cn("flex items-center justify-between rounded-2xl px-4 py-2.5", i === 0 ? "bg-white/15" : "bg-white/5")}>
                      <span className="font-mono text-3xl font-bold">{String(n.token).padStart(2, "0")}</span>
                      <span className="flex items-center gap-1.5 text-slate-300"><Clock className="h-4 w-4" />{minutesLabel(n.eta_min)}</span>
                    </li>
                  ))}
                </ul>
                {d.waiting > 4 && <p className="mt-2 text-sm text-slate-400">+{d.waiting - 4} more waiting</p>}
              </div>
            </div>
          </section>
        ))}
      </main>

      <footer className="absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-white/10 bg-slate-950/80 px-8 py-4 backdrop-blur">
        <div>
          <p className="text-lg text-slate-300">Just arrived? Scan to join the queue and track your turn on your phone.</p>
          <p className="mt-1 text-xs text-slate-500">{SITE.name} · © {SITE.year} {AUTHOR.name}</p>
        </div>
        {origin && <div className="rounded-xl bg-white p-1.5"><QRCodeSVG value={`${origin}/c/${slug}?mode=walkin`} size={64} /></div>}
      </footer>
    </div>
  );
}

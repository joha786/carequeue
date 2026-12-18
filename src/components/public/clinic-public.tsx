"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock, Footprints, MapPin, Phone, Stethoscope, Users } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState, Spinner } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { PublicClinic, PublicDoctor } from "@/lib/types";
import { cn, errorMessage, minutesLabel, todayIn } from "@/lib/utils";

type Mode = "walkin" | "booking";

function DoctorCard({ d, selected, onSelect, mode }: { d: PublicDoctor; selected: boolean; onSelect: () => void; mode: Mode }) {
  const wait = Math.round(d.waiting * Number(d.avg_consult_min));
  const closed = mode === "walkin" && d.status === "off";
  return (
    <button type="button" disabled={closed} onClick={onSelect}
      className={cn("w-full rounded-2xl border bg-white p-4 text-left transition",
        selected ? "border-brand-500 ring-4 ring-brand-500/15" : "border-slate-200 hover:border-slate-300 hover:shadow-soft",
        closed && "cursor-not-allowed opacity-50")}>
      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-lg font-bold text-white" style={{ background: d.color }}>{d.name.replace(/^Dr\.?\s*/i, "")[0]}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{d.name}</p>
          <p className="truncate text-sm text-slate-500">{d.specialty}{d.room ? ` · Room ${d.room}` : ""}</p>
        </div>
        {selected && <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-600" />}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        {mode === "walkin" ? (
          d.status === "off" ? <Badge>Not seeing patients now</Badge> : (
            <>
              <Badge tone={d.status === "available" ? "green" : "amber"}>{d.status === "available" ? "Seeing patients" : "On a short break"}</Badge>
              <span className="flex items-center gap-1 text-slate-500"><Users className="h-3.5 w-3.5" />{d.waiting} waiting</span>
              <span className="flex items-center gap-1 text-slate-500"><Clock className="h-3.5 w-3.5" />~{minutesLabel(wait)} wait</span>
            </>
          )
        ) : (
          <>{d.fee ? <Badge tone="slate">Fee ৳{d.fee}</Badge> : null}<span className="text-slate-500">About {Math.round(Number(d.avg_consult_min))} min per visit</span></>
        )}
      </div>
    </button>
  );
}

function SlotPicker({ doctor, tz, value, onChange }: { doctor: PublicDoctor; tz: string; value: string | null; onChange: (v: string) => void }) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => todayIn(tz, i)), [tz]);
  const [day, setDay] = useState(days[0]!);
  const [slots, setSlots] = useState<{ slot_at: string; label: string }[] | null>(null);

  useEffect(() => {
    setSlots(null);
    supabaseBrowser().rpc("get_available_slots", { p_doctor: doctor.id, p_date: day }).then(({ data, error }) => {
      if (error) toast.error(error.message);
      setSlots((data ?? []) as { slot_at: string; label: string }[]);
    });
  }, [doctor.id, day]);

  return (
    <div>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 scrollbar-thin">
        {days.map((d, i) => {
          const date = new Date(d + "T12:00:00Z");
          const open = doctor.schedule.some((s) => s.weekday === date.getUTCDay());
          return (
            <button key={d} type="button" onClick={() => setDay(d)} disabled={!open}
              className={cn("flex w-16 shrink-0 flex-col items-center rounded-2xl border py-2.5 text-sm transition",
                day === d ? "border-brand-600 bg-brand-600 text-white shadow-lg shadow-brand-600/25" : "border-slate-200 bg-white hover:border-slate-300",
                !open && "opacity-40")}>
              <span className="text-[11px] font-medium uppercase opacity-80">{i === 0 ? "Today" : new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" }).format(date)}</span>
              <span className="text-lg font-bold">{date.getUTCDate()}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-3">
        {!slots ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded-xl bg-slate-100" />)}</div>
        ) : slots.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">No open slots on this day. Try another date.</p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.map((s) => (
              <button key={s.slot_at} type="button" onClick={() => onChange(s.slot_at)}
                className={cn("h-10 rounded-xl border text-sm font-medium transition",
                  value === s.slot_at ? "border-brand-600 bg-brand-50 text-brand-800 ring-2 ring-brand-500/20" : "border-slate-200 bg-white hover:border-brand-300")}>
                {s.label.replace(/^0/, "")}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function ClinicPublic({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ mode?: string }> }) {
  const { slug } = use(params);
  const sp = use(searchParams);
  const router = useRouter();
  const [clinic, setClinic] = useState<PublicClinic | null | undefined>(undefined);
  const [mode, setMode] = useState<Mode>(sp.mode === "walkin" ? "walkin" : "booking");
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", age: "", reason: "" });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const load = () => supabaseBrowser().rpc("get_clinic_public", { p_slug: slug }).then(({ data }) => setClinic((data as PublicClinic) ?? null));
    load();
    const iv = setInterval(load, 20000);
    return () => clearInterval(iv);
  }, [slug]);

  if (clinic === undefined) return <Spinner label="Loading clinic" />;
  if (clinic === null) return <EmptyState icon={<Stethoscope className="h-5 w-5" />} title="Clinic not found">Check the link and try again.</EmptyState>;

  const doctor = clinic.doctors.find((d) => d.id === doctorId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!doctor) return toast.error("Please choose a doctor");
    if (mode === "booking" && !slot) return toast.error("Please choose a time");
    setSubmitting(true);
    const supabase = supabaseBrowser();
    const args = { p_slug: slug, p_doctor: doctor.id, p_name: form.name, p_phone: form.phone, p_age: form.age ? Number(form.age) : null, p_reason: form.reason };
    const { data, error } = mode === "booking"
      ? await supabase.rpc("book_visit", { ...args, p_slot: slot })
      : await supabase.rpc("join_walkin", args);
    if (error) { setSubmitting(false); return toast.error(errorMessage(error)); }
    fetch("/api/notify/ticket", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: data.code }) }).catch(() => {});
    router.push(`/t/${data.code}?new=1`);
  }

  return (
    <div className="min-h-dvh bg-slate-50">
      <div className="relative overflow-hidden bg-slate-950 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_20%_0%,rgba(39,188,170,0.35),transparent)]" />
        <div className="relative mx-auto max-w-3xl px-5 pb-20 pt-8">
          <div className="flex items-center gap-2 text-sm text-slate-300"><LogoMark className="h-6 w-6" />CareQueue</div>
          <h1 className="mt-6 text-3xl font-bold sm:text-4xl">{clinic.name}</h1>
          {clinic.about && <p className="mt-2 max-w-xl text-slate-300">{clinic.about}</p>}
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300">
            {clinic.address && <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4" />{clinic.address}</span>}
            {clinic.phone && <a href={`tel:${clinic.phone}`} className="flex items-center gap-1.5 hover:text-white"><Phone className="h-4 w-4" />{clinic.phone}</a>}
          </div>
        </div>
      </div>

      <div className="relative mx-auto -mt-12 max-w-3xl px-5 pb-16">
        <Card className="p-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            {([["booking", "Book an appointment", CalendarDays], ["walkin", "I'm at the clinic now", Footprints]] as const).map(([m, label, Icon]) => (
              <button key={m} onClick={() => { setMode(m); setSlot(null); }}
                className={cn("flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold transition",
                  mode === m ? "bg-brand-600 text-white shadow-md shadow-brand-600/25" : "text-slate-600 hover:bg-slate-50")}>
                <Icon className="h-4 w-4" />{label}
              </button>
            ))}
          </div>
        </Card>

        <form onSubmit={submit} className="mt-6 space-y-6">
          <section>
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><span className="grid h-6 w-6 place-items-center rounded-full bg-slate-900 text-xs text-white">1</span>Choose a doctor</h2>
            {clinic.doctors.length === 0 ? <Card><EmptyState title="No doctors available yet" /></Card> : (
              <div className="grid gap-3 sm:grid-cols-2">
                {clinic.doctors.map((d) => <DoctorCard key={d.id} d={d} mode={mode} selected={d.id === doctorId} onSelect={() => { setDoctorId(d.id); setSlot(null); }} />)}
              </div>
            )}
          </section>

          {doctor && mode === "booking" && (
            <section className="animate-fade-up">
              <h2 className="mb-3 flex items-center gap-2 font-semibold"><span className="grid h-6 w-6 place-items-center rounded-full bg-slate-900 text-xs text-white">2</span>Pick a time</h2>
              <Card className="p-4"><SlotPicker doctor={doctor} tz={clinic.timezone} value={slot} onChange={setSlot} /></Card>
            </section>
          )}

          {doctor && (mode === "walkin" || slot) && (
            <section className="animate-fade-up">
              <h2 className="mb-3 flex items-center gap-2 font-semibold"><span className="grid h-6 w-6 place-items-center rounded-full bg-slate-900 text-xs text-white">{mode === "booking" ? 3 : 2}</span>Your details</h2>
              <Card className="space-y-4 p-5">
                <div className="grid gap-4 sm:grid-cols-[1fr_110px]">
                  <Field label="Full name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoComplete="name" /></Field>
                  <Field label="Age"><Input type="number" min={0} max={120} value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} /></Field>
                </div>
                <Field label="Mobile number" hint="We text you when to leave home and when it's your turn.">
                  <Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="01711-000000" required autoComplete="tel" />
                </Field>
                <Field label="What brings you in?" hint="Optional. Helps the doctor prepare.">
                  <Textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="e.g. Fever and sore throat for 2 days" />
                </Field>
                <Button type="submit" size="lg" className="w-full" loading={submitting}>
                  {mode === "booking" ? "Confirm appointment" : "Join the queue"}
                </Button>
                <p className="text-center text-xs text-slate-500">You will get a live tracking link. No app or account needed.</p>
              </Card>
            </section>
          )}
        </form>
        <p className="mt-10 text-center text-xs text-slate-400"><Link href="/" className="inline-flex items-center gap-1 hover:text-slate-600"><ArrowLeft className="h-3 w-3" />Powered by CareQueue</Link></p>
      </div>
    </div>
  );
}

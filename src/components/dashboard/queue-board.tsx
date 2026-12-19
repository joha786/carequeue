"use client";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowRightLeft, BellRing, Check, ChevronDown, Clock, Coffee, LogIn, MoreHorizontal, Play, Plus, Search, SkipForward, Timer, UserX, Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { supabaseBrowser } from "@/lib/supabase/client";
import { callNext, moveVisit, notifyQueue, setPriority, setVisitStatus } from "@/lib/client/actions";
import { etaFor, orderQueue, useTodayVisits } from "@/lib/client/use-visits";
import type { Doctor, DoctorStatus, Visit } from "@/lib/types";
import { cn, fmtTime, minutesLabel, minutesSince } from "@/lib/utils";
import { AddPatientModal } from "./add-patient";
import { useClinic } from "./clinic-context";
import { PriorityBadge, RiskBadge, SourceBadge, TokenChip } from "./visit-bits";

const STATUS_STYLES: Record<DoctorStatus, string> = {
  available: "bg-emerald-500",
  on_break: "bg-amber-500",
  off: "bg-slate-400",
};

function RowMenu({ v, doctors, onClose }: { v: Visit; doctors: Doctor[]; onClose: () => void }) {
  const item = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100";
  return (
    <div className="absolute right-0 top-9 z-20 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lift animate-fade-up" onMouseLeave={onClose}>
      <p className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Priority</p>
      <button className={item} onClick={() => { setPriority(v, 2, "Urgent (front desk)"); onClose(); }}>Mark urgent</button>
      <button className={item} onClick={() => { setPriority(v, 1, "Priority (front desk)"); onClose(); }}>Mark priority</button>
      {v.priority > 0 && <button className={item} onClick={() => { setPriority(v, 0, null); onClose(); }}>Back to normal</button>}
      <div className="my-1 h-px bg-slate-100" />
      <p className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Move to</p>
      {doctors.filter((d) => d.id !== v.doctor_id && d.is_active).map((d) => (
        <button key={d.id} className={item} onClick={() => { moveVisit(v, d.id); onClose(); }}>
          <ArrowRightLeft className="h-3.5 w-3.5 text-slate-400" />{d.name}
        </button>
      ))}
      <div className="my-1 h-px bg-slate-100" />
      <button className={cn(item, "text-rose-600 hover:bg-rose-50")} onClick={() => { setVisitStatus(v, "no_show"); onClose(); }}>
        <UserX className="h-4 w-4" />Mark no-show
      </button>
      <button className={cn(item, "text-rose-600 hover:bg-rose-50")} onClick={() => { setVisitStatus(v, "cancelled"); onClose(); }}>
        Cancel visit
      </button>
    </div>
  );
}

function DoctorColumn({ doctor, visits, doctors, tz, onAdd, now }: { doctor: Doctor; visits: Visit[]; doctors: Doctor[]; tz: string; onAdd: () => void; now: number }) {
  const [menu, setMenu] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mine = visits.filter((v) => v.doctor_id === doctor.id);
  const current = mine.filter((v) => v.status === "called" || v.status === "in_consult").sort((a, b) => (b.called_at ?? "").localeCompare(a.called_at ?? ""))[0];
  const waiting = orderQueue(mine.filter((v) => v.status === "waiting"));
  const booked = mine.filter((v) => v.status === "booked").sort((a, b) => (a.scheduled_at ?? "").localeCompare(b.scheduled_at ?? ""));
  const done = mine.filter((v) => v.status === "done").length;
  const avg = Number(doctor.avg_consult_min);
  const delay = Math.max(0, ...waiting.map((v, i) => (v.scheduled_at ? Math.round((now + etaFor(i + 1, avg, current) * 60000 - new Date(v.scheduled_at).getTime()) / 60000) : 0)));

  async function setStatus(status: DoctorStatus) {
    const { error } = await supabaseBrowser().from("doctors").update({ status }).eq("id", doctor.id);
    if (error) return toast.error(error.message);
    notifyQueue(doctor.id, `doctor_${status}`);
  }

  return (
    <Card className="flex min-w-0 flex-col overflow-hidden">
      {/* Header */}
      <div className="border-b border-slate-100 p-4" style={{ background: `linear-gradient(135deg, ${doctor.color}14, transparent 60%)` }}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className={cn("h-2.5 w-2.5 rounded-full", STATUS_STYLES[doctor.status])} />
              <h3 className="truncate font-semibold">{doctor.name}</h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">{doctor.specialty}{doctor.room ? ` · Room ${doctor.room}` : ""}</p>
          </div>
          <div className="relative">
            <select value={doctor.status} onChange={(e) => setStatus(e.target.value as DoctorStatus)}
              className="h-8 appearance-none rounded-lg border border-slate-200 bg-white pl-2.5 pr-7 text-xs font-medium text-slate-700">
              <option value="available">Available</option>
              <option value="on_break">On break</option>
              <option value="off">Off duty</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-2 h-4 w-4 text-slate-400" />
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-white/80 px-2 py-1.5"><p className="text-lg font-bold">{waiting.length}</p><p className="text-[11px] text-slate-500">Waiting</p></div>
          <div className="rounded-xl bg-white/80 px-2 py-1.5"><p className="text-lg font-bold">{avg.toFixed(0)}<span className="text-xs font-medium text-slate-400">m</span></p><p className="text-[11px] text-slate-500">Avg visit</p></div>
          <div className="rounded-xl bg-white/80 px-2 py-1.5"><p className="text-lg font-bold">{done}</p><p className="text-[11px] text-slate-500">Seen</p></div>
        </div>
        {delay >= 10 && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
            <BellRing className="h-4 w-4" /> Running about {delay} min behind. Booked patients are being updated by SMS.
          </div>
        )}
      </div>

      {/* Now serving */}
      <div className="border-b border-slate-100 p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Now serving</p>
        {current ? (
          <div className="mt-2 flex items-center gap-3">
            <TokenChip token={current.token} color={doctor.color} size="lg" className={current.status === "called" ? "animate-pulse-ring" : ""} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{current.patient_name}</p>
              <p className="text-xs text-slate-500">
                {current.status === "called" ? `Called ${minutesSince(current.called_at)} min ago` : `In consultation · ${minutesSince(current.started_at)} min`}
              </p>
              <div className="mt-2 flex gap-1.5">
                {current.status === "called" && (
                  <Button size="sm" variant="secondary" onClick={() => setVisitStatus(current, "in_consult")}><Play className="h-3.5 w-3.5" />Start</Button>
                )}
                <Button size="sm" variant="outline" onClick={() => setVisitStatus(current, "done")}><Check className="h-3.5 w-3.5" />Done</Button>
                {current.status === "called" && (
                  <Button size="sm" variant="ghost" onClick={() => setVisitStatus(current, "waiting")} title="Patient not here yet: send back to the line">
                    <SkipForward className="h-3.5 w-3.5" />Recall later
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-500">No one is with the doctor.</p>
        )}
        <Button className="mt-4 w-full" size="lg" loading={busy} disabled={!waiting.length && !current}
          onClick={async () => { setBusy(true); await callNext(doctor.id, current, waiting[0]); setBusy(false); }}>
          <BellRing className="h-4 w-4" />{current ? "Finish & call next" : "Call next patient"}
        </Button>
      </div>

      {/* Waiting list */}
      <div className="flex-1 p-2">
        <div className="flex items-center justify-between px-2 py-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">In line</p>
          <button onClick={onAdd} className="flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"><Plus className="h-3.5 w-3.5" />Add</button>
        </div>
        {waiting.length === 0 ? (
          <EmptyState icon={<Users className="h-5 w-5" />} title="The line is empty">New walk-ins and checked-in bookings appear here.</EmptyState>
        ) : (
          <ul className="space-y-1.5">
            {waiting.map((v, i) => (
              <li key={v.id} className="group relative flex items-start gap-3 rounded-xl border border-transparent p-2.5 transition hover:border-slate-200 hover:bg-slate-50">
                <TokenChip token={v.token} size="sm" color={i === 0 ? doctor.color : "#334155"} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold">{v.patient_name}{v.patient_age ? <span className="font-normal text-slate-400"> · {v.patient_age}y</span> : null}</p>
                    <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-600"><Clock className="h-3.5 w-3.5 text-slate-400" />{minutesLabel(etaFor(i + 1, avg, current))}</span>
                  </div>
                  {v.reason && <p className="truncate text-xs text-slate-500">{v.reason}</p>}
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <SourceBadge v={v} />
                    <PriorityBadge v={v} />
                    {v.scheduled_at && <Badge tone="slate"><Timer className="h-3 w-3" />{fmtTime(v.scheduled_at, tz)}</Badge>}
                    <span className="text-[11px] text-slate-400">waiting {minutesSince(v.checked_in_at)}m</span>
                  </div>
                </div>
                <button className="rounded-lg p-1 text-slate-400 opacity-60 hover:bg-white hover:text-slate-700 group-hover:opacity-100" onClick={() => setMenu(menu === v.id ? null : v.id)}>
                  <MoreHorizontal className="h-4 w-4" />
                </button>
                {menu === v.id && <RowMenu v={v} doctors={doctors} onClose={() => setMenu(null)} />}
              </li>
            ))}
          </ul>
        )}

        {booked.length > 0 && (
          <>
            <p className="px-2 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Booked, not arrived yet</p>
            <ul className="space-y-1">
              {booked.map((v) => (
                <li key={v.id} className="flex items-center gap-3 rounded-xl p-2.5 text-sm hover:bg-slate-50">
                  <span className="w-16 shrink-0 text-xs font-semibold text-slate-500">{fmtTime(v.scheduled_at, tz)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{v.patient_name}</p>
                    <RiskBadge v={v} />
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setVisitStatus(v, "waiting")}><LogIn className="h-3.5 w-3.5" />Arrived</Button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Card>
  );
}

export function QueueBoard() {
  const { clinic, doctors, today } = useClinic();
  const { visits, loading, tick } = useTodayVisits(clinic.id, today);
  const [query, setQuery] = useState("");
  const [now, setNow] = useState(0);
  useEffect(() => { setNow(Date.now()); }, [tick, visits]);
  const [adding, setAdding] = useState<string | null>(null);
  const active = doctors.filter((d) => d.is_active);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return visits;
    return visits.filter((v) => v.patient_name.toLowerCase().includes(q) || v.patient_phone.includes(q) || String(v.token) === q);
  }, [visits, query]);

  if (!active.length) {
    return (
      <Card><EmptyState icon={<Coffee className="h-5 w-5" />} title="No doctors yet">Add a doctor in Doctors &amp; hours to start a queue.</EmptyState></Card>
    );
  }

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <Input className="pl-10" placeholder="Search by name, phone or token" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Button onClick={() => setAdding(active[0]!.id)}><Plus className="h-4 w-4" />Add patient</Button>
      </div>
      {loading ? (
        <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,350px),1fr))]">{[0, 1, 2].map((i) => <div key={i} className="h-[520px] animate-pulse rounded-2xl bg-slate-200/60" />)}</div>
      ) : (
        <div className="grid items-start gap-5 pb-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,350px),1fr))]">
          {active.map((d) => (
            <DoctorColumn key={d.id} doctor={d} visits={filtered} doctors={doctors} tz={clinic.timezone} now={now} onAdd={() => setAdding(d.id)} />
          ))}
        </div>
      )}
      {adding && <AddPatientModal key={adding} open onClose={() => setAdding(null)} defaultDoctor={adding} />}
    </>
  );
}

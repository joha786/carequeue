"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, BellRing, Check, Clock, History, Loader2, Play, Sparkles, Stethoscope, Users } from "lucide-react";
import { PageHeader } from "@/components/dashboard/shell";
import { useClinic } from "@/components/dashboard/clinic-context";
import { PriorityBadge, SourceBadge, TokenChip } from "@/components/dashboard/visit-bits";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader, EmptyState } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { callNext, setVisitStatus } from "@/lib/client/actions";
import { etaFor, orderQueue, useTodayVisits } from "@/lib/client/use-visits";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { AiSummary, Visit } from "@/lib/types";
import { cn, fmtDate, minutesLabel, minutesSince } from "@/lib/utils";

const URGENCY = {
  routine: { label: "Routine", tone: "green" as const },
  soon: { label: "See soon", tone: "amber" as const },
  urgent: { label: "Urgent", tone: "rose" as const },
};

function Summary({ visit }: { visit: Visit }) {
  const [summary, setSummary] = useState<AiSummary | null>(visit.ai_summary);
  const [loading, setLoading] = useState(false);

  useEffect(() => { setSummary(visit.ai_summary); }, [visit.id, visit.ai_summary]);

  async function generate() {
    setLoading(true);
    try {
      const res = await fetch("/api/ai/summary", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ visitId: visit.id }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not summarise");
      setSummary(json.summary);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not summarise");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!visit.ai_summary && visit.reason) generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visit.id]);

  if (!visit.reason) return <p className="text-sm text-slate-500">The patient did not describe their symptoms.</p>;
  if (loading && !summary) return <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Preparing a pre-visit summary…</p>;
  if (!summary) return <Button size="sm" variant="secondary" onClick={generate}><Sparkles className="h-4 w-4" />Summarise symptoms</Button>;
  const u = URGENCY[summary.urgency] ?? URGENCY.routine;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Badge tone={u.tone}>{u.label}</Badge>
        <span className="text-[11px] text-slate-400">{summary.source === "ai" ? "AI summary · verify clinically" : "Rule-based summary"}</span>
      </div>
      <p className="text-sm leading-relaxed text-slate-700">{summary.summary}</p>
      {summary.red_flags.length > 0 && (
        <div className="rounded-xl bg-rose-50 p-3 ring-1 ring-rose-200">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-700"><AlertTriangle className="h-3.5 w-3.5" />Red flags</p>
          <ul className="mt-1 list-disc pl-5 text-sm text-rose-800">{summary.red_flags.map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
      )}
      {summary.suggested_questions.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-slate-500">Questions to ask</p>
          <ul className="mt-1 list-disc pl-5 text-sm text-slate-700">{summary.suggested_questions.map((q) => <li key={q}>{q}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

function PatientHistory({ visit }: { visit: Visit }) {
  const [rows, setRows] = useState<Visit[] | null>(null);
  useEffect(() => {
    if (!visit.patient_phone || visit.patient_phone === "n/a") { setRows([]); return; }
    supabaseBrowser().from("visits").select("*").eq("clinic_id", visit.clinic_id).eq("patient_phone", visit.patient_phone)
      .neq("id", visit.id).order("visit_date", { ascending: false }).limit(5)
      .then(({ data }) => setRows((data ?? []) as Visit[]));
  }, [visit.id, visit.clinic_id, visit.patient_phone]);
  if (!rows) return <p className="text-sm text-slate-400">Loading…</p>;
  if (!rows.length) return <p className="text-sm text-slate-500">First visit to this clinic.</p>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.id} className="flex items-start justify-between gap-3 text-sm">
          <span className="text-slate-700">{r.reason ?? "No reason recorded"}</span>
          <span className="shrink-0 text-xs text-slate-400">{fmtDate(r.visit_date)} · {r.status.replace("_", " ")}</span>
        </li>
      ))}
    </ul>
  );
}

export default function DoctorRoom() {
  const { clinic, doctors, staff, today } = useClinic();
  const active = doctors.filter((d) => d.is_active);
  const [doctorId, setDoctorId] = useState(staff.doctor_id ?? active[0]?.id ?? "");
  const doctor = doctors.find((d) => d.id === doctorId);
  const { visits } = useTodayVisits(clinic.id, today);
  const [busy, setBusy] = useState(false);

  if (!doctor) return <Card><EmptyState icon={<Stethoscope className="h-5 w-5" />} title="No doctors yet">Add a doctor first.</EmptyState></Card>;

  const mine = visits.filter((v) => v.doctor_id === doctor.id);
  const current = mine.filter((v) => v.status === "called" || v.status === "in_consult").sort((a, b) => (b.called_at ?? "").localeCompare(a.called_at ?? ""))[0];
  const waiting = orderQueue(mine.filter((v) => v.status === "waiting"));
  const seen = mine.filter((v) => v.status === "done");
  const avg = Number(doctor.avg_consult_min);

  return (
    <>
      <PageHeader
        title="Doctor room"
        description="A focused view for the doctor: the patient in front of you and who is next."
        actions={
          <Select className="w-64" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
            {active.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center" style={{ background: `linear-gradient(120deg, ${doctor.color}18, transparent 55%)` }}>
              {current ? (
                <>
                  <TokenChip token={current.token} color={doctor.color} size="lg" className={cn("h-20 min-w-24 text-3xl", current.status === "called" && "animate-pulse-ring")} />
                  <div className="flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{current.status === "called" ? "Called, on the way in" : "In consultation"}</p>
                    <h2 className="mt-1 text-2xl font-bold">{current.patient_name}</h2>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                      {current.patient_age != null && <span>{current.patient_age} years</span>}
                      <SourceBadge v={current} /><PriorityBadge v={current} />
                      <span className="flex items-center gap-1 text-slate-500"><Clock className="h-4 w-4" />{minutesSince(current.started_at ?? current.called_at)} min</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {current.status === "called" && <Button variant="secondary" onClick={() => setVisitStatus(current, "in_consult")}><Play className="h-4 w-4" />Start</Button>}
                    <Button loading={busy} onClick={async () => { setBusy(true); await callNext(doctor.id, current, waiting[0]); setBusy(false); }}>
                      <Check className="h-4 w-4" />Finish & call next
                    </Button>
                  </div>
                </>
              ) : (
                <div className="flex w-full flex-col items-center gap-4 py-6 text-center">
                  <div className="rounded-2xl bg-white p-3 shadow-soft"><Stethoscope className="h-7 w-7 text-brand-600" /></div>
                  <div><h2 className="text-xl font-bold">Ready for the next patient</h2><p className="text-sm text-slate-500">{waiting.length} waiting</p></div>
                  <Button size="lg" disabled={!waiting.length} loading={busy} onClick={async () => { setBusy(true); await callNext(doctor.id, undefined, waiting[0]); setBusy(false); }}>
                    <BellRing className="h-4 w-4" />Call next patient
                  </Button>
                </div>
              )}
            </div>
          </Card>

          {current && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader title={<span className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-brand-600" />Pre-visit summary</span>} description={current.reason ? `"${current.reason}"` : undefined} />
                <div className="p-5"><Summary visit={current} /></div>
              </Card>
              <Card>
                <CardHeader title={<span className="flex items-center gap-2"><History className="h-4 w-4 text-slate-500" />Previous visits</span>} />
                <div className="p-5"><PatientHistory visit={current} /></div>
              </Card>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Up next" description={`Learned pace: about ${avg.toFixed(1)} min per patient`} />
            {waiting.length === 0 ? (
              <EmptyState icon={<Users className="h-5 w-5" />} title="No one waiting" />
            ) : (
              <ul className="divide-y divide-slate-100">
                {waiting.slice(0, 8).map((v, i) => (
                  <li key={v.id} className="flex items-center gap-3 px-5 py-3">
                    <TokenChip token={v.token} size="sm" color={i === 0 ? doctor.color : "#334155"} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{v.patient_name}</p>
                      <p className="truncate text-xs text-slate-500">{v.reason ?? "No reason given"}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-semibold">{minutesLabel(etaFor(i + 1, avg, current))}</p>
                      <PriorityBadge v={v} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-5">
            <p className="text-sm font-medium text-slate-500">Seen today</p>
            <p className="mt-1 font-display text-3xl font-bold">{seen.length}</p>
          </Card>
        </div>
      </div>
    </>
  );
}

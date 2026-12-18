"use client";
import Link from "next/link";
import { useMemo } from "react";
import { Activity, ArrowRight, CalendarCheck, CheckCircle2, Clock, ExternalLink, Hourglass, Monitor, UserX, Users } from "lucide-react";
import { PageHeader } from "@/components/dashboard/shell";
import { useClinic } from "@/components/dashboard/clinic-context";
import { TokenChip } from "@/components/dashboard/visit-bits";
import { buttonClass } from "@/components/ui/button";
import { Badge, Card, CardHeader, EmptyState, Stat } from "@/components/ui/card";
import { etaFor, orderQueue, useTodayVisits } from "@/lib/client/use-visits";
import { fmtTime, minutesLabel, STATUS_LABEL } from "@/lib/utils";

export default function Overview() {
  const { clinic, doctors, today, user } = useClinic();
  const { visits, loading } = useTodayVisits(clinic.id, today);
  const first = ((user.user_metadata?.full_name as string) || "").split(" ")[0];

  const stats = useMemo(() => {
    const done = visits.filter((v) => v.status === "done");
    const waiting = visits.filter((v) => v.status === "waiting");
    const waits = done.filter((v) => v.checked_in_at && v.called_at)
      .map((v) => (new Date(v.called_at!).getTime() - new Date(v.checked_in_at!).getTime()) / 60000)
      .filter((m) => m >= 0 && m < 600);
    const avgWait = waits.length ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length) : null;
    const noShow = visits.filter((v) => v.status === "no_show").length;
    const booked = visits.filter((v) => v.status === "booked").length;
    return { done: done.length, waiting: waiting.length, avgWait, noShow, booked, total: visits.filter((v) => v.status !== "cancelled").length };
  }, [visits]);

  const recent = [...visits].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6);
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: clinic.timezone }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <>
      <PageHeader
        title={`${greeting}${first ? `, ${first}` : ""}`}
        description={new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: clinic.timezone }).format(new Date()) + ` · ${clinic.name}`}
        actions={
          <>
            <a href={`/display/${clinic.slug}`} target="_blank" className={buttonClass("outline")}><Monitor className="h-4 w-4" />Open TV screen</a>
            <Link href="/dashboard/queue" className={buttonClass("primary")}>Go to live queue <ArrowRight className="h-4 w-4" /></Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Waiting now" value={loading ? "–" : stats.waiting} sub={`${stats.booked} more booked later today`} icon={<Users className="h-4 w-4" />} />
        <Stat label="Seen today" value={loading ? "–" : stats.done} sub={`of ${stats.total} visits`} icon={<CheckCircle2 className="h-4 w-4" />} accent="blue" />
        <Stat label="Average wait" value={stats.avgWait == null ? "–" : `${stats.avgWait}m`} sub="from check-in to being called" icon={<Hourglass className="h-4 w-4" />} accent="violet" />
        <Stat label="No-shows" value={loading ? "–" : stats.noShow} sub="today" icon={<UserX className="h-4 w-4" />} accent="amber" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Doctors right now" description="Live status, who is inside and the next estimated call" />
          <div className="grid gap-px bg-slate-100 sm:grid-cols-2">
            {doctors.filter((d) => d.is_active).map((d) => {
              const mine = visits.filter((v) => v.doctor_id === d.id);
              const current = mine.find((v) => v.status === "called" || v.status === "in_consult");
              const line = orderQueue(mine.filter((v) => v.status === "waiting"));
              return (
                <div key={d.id} className="bg-white p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 place-items-center rounded-xl text-sm font-bold text-white" style={{ background: d.color }}>{d.name.replace(/^Dr\.?\s*/i, "")[0]}</span>
                      <div><p className="font-semibold">{d.name}</p><p className="text-xs text-slate-500">{d.specialty}</p></div>
                    </div>
                    <Badge tone={d.status === "available" ? "green" : d.status === "on_break" ? "amber" : "slate"}>{d.status.replace("_", " ")}</Badge>
                  </div>
                  <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
                    <span className="flex items-center gap-2 text-slate-600">
                      {current ? <><TokenChip token={current.token} size="sm" color={d.color} />{current.patient_name}</> : "No one inside"}
                    </span>
                    <span className="text-xs text-slate-500">{line.length} waiting{line.length ? ` · last ~${minutesLabel(etaFor(line.length, Number(d.avg_consult_min), current))}` : ""}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHeader title="Latest activity" action={<Link href="/dashboard/queue" className="text-sm font-semibold text-brand-700">View queue</Link>} />
          {recent.length === 0 ? (
            <EmptyState icon={<Activity className="h-5 w-5" />} title="Quiet so far">
              Share your booking link and QR code so patients can join.
              <a href={`/c/${clinic.slug}`} target="_blank" className="mt-3 flex items-center justify-center gap-1 font-semibold text-brand-700"><ExternalLink className="h-4 w-4" />Open booking page</a>
            </EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recent.map((v) => (
                <li key={v.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="rounded-lg bg-slate-100 p-2 text-slate-500">{v.source === "booking" ? <CalendarCheck className="h-4 w-4" /> : <Clock className="h-4 w-4" />}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{v.patient_name} <span className="font-normal text-slate-400">· token {v.token}</span></p>
                    <p className="text-xs text-slate-500">{doctors.find((d) => d.id === v.doctor_id)?.name} · {fmtTime(v.created_at, clinic.timezone)}</p>
                  </div>
                  <Badge tone={v.status === "done" ? "green" : v.status === "waiting" ? "brand" : v.status === "no_show" || v.status === "cancelled" ? "rose" : "slate"}>{STATUS_LABEL[v.status]}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

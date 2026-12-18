"use client";
import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarRange, Hourglass, TrendingDown, Users } from "lucide-react";
import { PageHeader } from "@/components/dashboard/shell";
import { useClinic } from "@/components/dashboard/clinic-context";
import { Card, CardHeader, EmptyState, Stat } from "@/components/ui/card";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Visit } from "@/lib/types";
import { cn, todayIn } from "@/lib/utils";

const INK = "#0a8078";
const AXIS = { fontSize: 12, fill: "#64748b" };
const GRID = "#eef2f6";

function ChartTooltip({ active, payload, label, unit }: { active?: boolean; payload?: { value: number }[]; label?: string; unit: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-lift">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="font-semibold text-slate-900">{payload[0]!.value} {unit}</p>
    </div>
  );
}

const waitMin = (v: Visit) => (v.checked_in_at && v.called_at ? (new Date(v.called_at).getTime() - new Date(v.checked_in_at).getTime()) / 60000 : null);

export default function Analytics() {
  const { clinic, doctors } = useClinic();
  const [range, setRange] = useState(14);
  const [visits, setVisits] = useState<Visit[] | null>(null);

  useEffect(() => {
    setVisits(null);
    supabaseBrowser().from("visits").select("*").eq("clinic_id", clinic.id).gte("visit_date", todayIn(clinic.timezone, -(range - 1))).limit(5000)
      .then(({ data }) => setVisits((data ?? []) as Visit[]));
  }, [clinic.id, clinic.timezone, range]);

  const data = useMemo(() => {
    if (!visits) return null;
    const real = visits.filter((v) => v.status !== "cancelled");
    const days: { day: string; label: string; visits: number; wait: number }[] = [];
    for (let i = range - 1; i >= 0; i--) {
      const day = todayIn(clinic.timezone, -i);
      const list = real.filter((v) => v.visit_date === day);
      const waits = list.map(waitMin).filter((m): m is number => m != null && m >= 0 && m < 600);
      days.push({
        day,
        label: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(day + "T12:00:00Z")),
        visits: list.length,
        wait: waits.length ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length) : 0,
      });
    }
    const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, label: `${((h + 11) % 12) + 1}${h < 12 ? "am" : "pm"}`, arrivals: 0 }));
    real.forEach((v) => {
      const t = v.checked_in_at ?? v.scheduled_at;
      if (!t) return;
      const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: clinic.timezone }).format(new Date(t))) % 24;
      hours[h]!.arrivals++;
    });
    const firstActive = hours.findIndex((h) => h.arrivals > 0);
    const lastActive = 23 - [...hours].reverse().findIndex((h) => h.arrivals > 0);
    const busyHours = firstActive < 0 ? [] : hours.slice(Math.max(firstActive - 1, 0), Math.min(lastActive + 2, 24));
    const byDoctor = doctors.map((d) => ({ name: d.name.replace(/^Dr\.?\s*/i, "Dr. "), seen: real.filter((v) => v.doctor_id === d.id && v.status === "done").length }))
      .sort((a, b) => b.seen - a.seen);
    const bySource = [
      { name: "Online booking", count: real.filter((v) => v.source === "booking").length },
      { name: "QR walk-in", count: real.filter((v) => v.source === "walkin").length },
      { name: "Front desk", count: real.filter((v) => v.source === "reception").length },
    ];
    const allWaits = real.map(waitMin).filter((m): m is number => m != null && m >= 0 && m < 600);
    const settled = real.filter((v) => ["done", "no_show"].includes(v.status));
    const noShowRate = settled.length ? Math.round((real.filter((v) => v.status === "no_show").length / settled.length) * 100) : 0;
    const peak = hours.reduce((a, b) => (b.arrivals > a.arrivals ? b : a), hours[0]!);
    return {
      days, busyHours, byDoctor, bySource, total: real.length, noShowRate,
      avgWait: allWaits.length ? Math.round(allWaits.reduce((a, b) => a + b, 0) / allWaits.length) : null,
      peak: peak.arrivals ? peak.label : "–",
    };
  }, [visits, range, clinic.timezone, doctors]);

  return (
    <>
      <PageHeader title="Analytics" description="How your clinic is running, from real visit data."
        actions={
          <div className="flex rounded-xl border border-slate-200 bg-white p-1">
            {[7, 14, 30].map((r) => (
              <button key={r} onClick={() => setRange(r)} className={cn("rounded-lg px-3 py-1.5 text-sm font-medium", range === r ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}>
                {r} days
              </button>
            ))}
          </div>
        } />
      {!data ? (
        <div className="grid gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200/60" />)}</div>
      ) : data.total === 0 ? (
        <Card><EmptyState icon={<CalendarRange className="h-5 w-5" />} title="No visits in this period">Charts appear once patients start booking and checking in.</EmptyState></Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Visits" value={data.total} sub={`last ${range} days`} icon={<Users className="h-4 w-4" />} />
            <Stat label="Average wait" value={data.avgWait == null ? "–" : `${data.avgWait}m`} sub="check-in to being called" icon={<Hourglass className="h-4 w-4" />} accent="violet" />
            <Stat label="No-show rate" value={`${data.noShowRate}%`} sub="of finished visits" icon={<TrendingDown className="h-4 w-4" />} accent="amber" />
            <Stat label="Busiest hour" value={data.peak} sub="most patients arrive" icon={<CalendarRange className="h-4 w-4" />} accent="blue" />
          </div>
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader title="Visits per day" />
              <div className="h-72 p-4">
                <ResponsiveContainer>
                  <AreaChart data={data.days} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <defs><linearGradient id="fillV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={INK} stopOpacity={0.25} /><stop offset="1" stopColor={INK} stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid stroke={GRID} vertical={false} />
                    <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
                    <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip unit="visits" />} cursor={{ stroke: "#94a3b8", strokeDasharray: 4 }} />
                    <Area type="monotone" dataKey="visits" stroke={INK} strokeWidth={2} fill="url(#fillV)" activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card>
              <CardHeader title="Average wait per day" description="Minutes from check-in to being called" />
              <div className="h-72 p-4">
                <ResponsiveContainer>
                  <BarChart data={data.days} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke={GRID} vertical={false} />
                    <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
                    <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip unit="min" />} cursor={{ fill: "#f1f5f9" }} />
                    <Bar dataKey="wait" fill="#6366f1" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card>
              <CardHeader title="Busiest hours" description="Patient arrivals by hour of day" />
              <div className="h-72 p-4">
                <ResponsiveContainer>
                  <BarChart data={data.busyHours} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke={GRID} vertical={false} />
                    <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
                    <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip unit="arrivals" />} cursor={{ fill: "#f1f5f9" }} />
                    <Bar dataKey="arrivals" fill={INK} radius={[4, 4, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <div className="grid gap-6">
              <Card>
                <CardHeader title="Patients seen by doctor" />
                <div className="space-y-3 p-5">
                  {data.byDoctor.map((d) => {
                    const max = Math.max(1, ...data.byDoctor.map((x) => x.seen));
                    return (
                      <div key={d.name} className="grid grid-cols-[140px_1fr_40px] items-center gap-3 text-sm">
                        <span className="truncate text-slate-600">{d.name}</span>
                        <div className="h-2.5 rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{ width: `${(d.seen / max) * 100}%` }} /></div>
                        <span className="text-right font-semibold">{d.seen}</span>
                      </div>
                    );
                  })}
                </div>
              </Card>
              <Card>
                <CardHeader title="How patients joined" />
                <div className="space-y-3 p-5">
                  {data.bySource.map((s) => (
                    <div key={s.name} className="grid grid-cols-[140px_1fr_48px] items-center gap-3 text-sm">
                      <span className="text-slate-600">{s.name}</span>
                      <div className="h-2.5 rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500" style={{ width: `${(s.count / Math.max(1, data.total)) * 100}%` }} /></div>
                      <span className="text-right font-semibold">{Math.round((s.count / Math.max(1, data.total)) * 100)}%</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </>
      )}
    </>
  );
}

"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CalendarClock, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { PageHeader } from "@/components/dashboard/shell";
import { useClinic } from "@/components/dashboard/clinic-context";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Doctor, Schedule } from "@/lib/types";
import { cn, DOCTOR_COLORS, errorMessage, WEEKDAYS } from "@/lib/utils";

function DoctorForm({ doctor, onClose }: { doctor: Partial<Doctor> | null; onClose: () => void }) {
  const { clinic, reloadDoctors } = useClinic();
  const [f, setF] = useState({
    name: doctor?.name ?? "", specialty: doctor?.specialty ?? "General Physician", room: doctor?.room ?? "",
    fee: doctor?.fee?.toString() ?? "", color: doctor?.color ?? DOCTOR_COLORS[0]!, is_active: doctor?.is_active ?? true,
    avg_consult_min: doctor?.avg_consult_min?.toString() ?? "10",
  });
  const [loading, setLoading] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const payload = { name: f.name, specialty: f.specialty, room: f.room || null, fee: f.fee ? Number(f.fee) : null, color: f.color, is_active: f.is_active, avg_consult_min: Number(f.avg_consult_min) || 10 };
    const supabase = supabaseBrowser();
    const { data, error } = doctor?.id
      ? await supabase.from("doctors").update(payload).eq("id", doctor.id).select().single()
      : await supabase.from("doctors").insert({ ...payload, clinic_id: clinic.id }).select().single();
    if (!error && !doctor?.id && data) {
      // Default hours so the doctor is bookable right away: Sat to Thu, 9 am to 5 pm.
      await supabase.from("doctor_schedules").insert([0, 1, 2, 3, 4, 6].map((weekday) => ({ doctor_id: data.id, weekday, start_time: "09:00", end_time: "17:00", slot_min: 15 })));
    }
    setLoading(false);
    if (error) return toast.error(errorMessage(error));
    toast.success(doctor?.id ? "Doctor updated" : "Doctor added with default hours");
    await reloadDoctors();
    onClose();
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Dr. Ayesha Rahman" required /></Field>
        <Field label="Specialty"><Input value={f.specialty} onChange={(e) => setF({ ...f, specialty: e.target.value })} required /></Field>
        <Field label="Room"><Input value={f.room} onChange={(e) => setF({ ...f, room: e.target.value })} placeholder="2" /></Field>
        <Field label="Consultation fee"><Input type="number" min={0} value={f.fee} onChange={(e) => setF({ ...f, fee: e.target.value })} placeholder="800" /></Field>
        <Field label="Starting minutes per patient" hint="CareQueue learns the real figure from each visit.">
          <Input type="number" min={2} max={90} value={f.avg_consult_min} onChange={(e) => setF({ ...f, avg_consult_min: e.target.value })} />
        </Field>
        <Field label="Status">
          <Select value={f.is_active ? "1" : "0"} onChange={(e) => setF({ ...f, is_active: e.target.value === "1" })}>
            <option value="1">Active</option><option value="0">Hidden (not bookable)</option>
          </Select>
        </Field>
      </div>
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">Colour</p>
        <div className="flex gap-2">
          {DOCTOR_COLORS.map((c) => (
            <button type="button" key={c} onClick={() => setF({ ...f, color: c })} className={cn("h-8 w-8 rounded-full ring-offset-2 transition", f.color === c && "ring-2 ring-slate-900")} style={{ background: c }} aria-label={c} />
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={loading}>{doctor?.id ? "Save changes" : "Add doctor"}</Button>
      </div>
    </form>
  );
}

function ScheduleEditor({ doctor, onClose }: { doctor: Doctor; onClose: () => void }) {
  const [rows, setRows] = useState<Omit<Schedule, "id" | "doctor_id">[] | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabaseBrowser().from("doctor_schedules").select("*").eq("doctor_id", doctor.id).order("weekday").order("start_time")
      .then(({ data }) => setRows((data ?? []).map((r) => ({ weekday: r.weekday, start_time: r.start_time.slice(0, 5), end_time: r.end_time.slice(0, 5), slot_min: r.slot_min }))));
  }, [doctor.id]);

  async function save() {
    if (!rows) return;
    if (rows.some((r) => r.end_time <= r.start_time)) return toast.error("Each shift must end after it starts");
    setSaving(true);
    const supabase = supabaseBrowser();
    const { error: e1 } = await supabase.from("doctor_schedules").delete().eq("doctor_id", doctor.id);
    const { error: e2 } = rows.length ? await supabase.from("doctor_schedules").insert(rows.map((r) => ({ ...r, doctor_id: doctor.id }))) : { error: null };
    setSaving(false);
    if (e1 || e2) return toast.error(errorMessage(e1 ?? e2));
    toast.success("Hours saved");
    onClose();
  }

  if (!rows) return <p className="text-sm text-slate-500">Loading…</p>;
  return (
    <div className="space-y-4">
      {WEEKDAYS.map((day, wd) => {
        const shifts = rows.map((r, i) => ({ ...r, i })).filter((r) => r.weekday === wd);
        return (
          <div key={day} className="flex flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-start">
            <p className="w-28 pt-2 text-sm font-semibold">{day}</p>
            <div className="flex-1 space-y-2">
              {shifts.length === 0 && <p className="pt-2 text-sm text-slate-400">Closed</p>}
              {shifts.map((s) => (
                <div key={s.i} className="flex flex-wrap items-center gap-2">
                  <Input type="time" className="h-9 w-32" value={s.start_time} onChange={(e) => setRows(rows.map((r, j) => (j === s.i ? { ...r, start_time: e.target.value } : r)))} />
                  <span className="text-slate-400">to</span>
                  <Input type="time" className="h-9 w-32" value={s.end_time} onChange={(e) => setRows(rows.map((r, j) => (j === s.i ? { ...r, end_time: e.target.value } : r)))} />
                  <Select className="h-9 w-28" value={s.slot_min} onChange={(e) => setRows(rows.map((r, j) => (j === s.i ? { ...r, slot_min: Number(e.target.value) } : r)))}>
                    {[10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
                  </Select>
                  <button className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" onClick={() => setRows(rows.filter((_, j) => j !== s.i))}><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
            <Button size="sm" variant="ghost" onClick={() => setRows([...rows, { weekday: wd, start_time: "09:00", end_time: "13:00", slot_min: 15 }])}><Plus className="h-3.5 w-3.5" />Shift</Button>
          </div>
        );
      })}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button loading={saving} onClick={save}>Save hours</Button>
      </div>
    </div>
  );
}

export default function DoctorsPage() {
  const { doctors } = useClinic();
  const [editing, setEditing] = useState<Partial<Doctor> | null | undefined>(undefined);
  const [hoursFor, setHoursFor] = useState<Doctor | null>(null);

  return (
    <>
      <PageHeader title="Doctors & hours" description="Who sees patients, when, and how long a visit usually takes."
        actions={<Button onClick={() => setEditing(null)}><Plus className="h-4 w-4" />Add doctor</Button>} />
      {doctors.length === 0 ? (
        <Card><EmptyState icon={<UserRound className="h-5 w-5" />} title="No doctors yet" action={<Button onClick={() => setEditing(null)}>Add your first doctor</Button>} /></Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {doctors.map((d) => (
            <Card key={d.id} className={cn("overflow-hidden", !d.is_active && "opacity-60")}>
              <div className="h-1.5" style={{ background: d.color }} />
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl text-lg font-bold text-white" style={{ background: d.color }}>{d.name.replace(/^Dr\.?\s*/i, "")[0]}</span>
                    <div><p className="font-semibold">{d.name}</p><p className="text-sm text-slate-500">{d.specialty}</p></div>
                  </div>
                  {!d.is_active && <Badge>Hidden</Badge>}
                </div>
                <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-slate-50 py-2"><dt className="text-[11px] text-slate-500">Room</dt><dd className="font-semibold">{d.room ?? "–"}</dd></div>
                  <div className="rounded-xl bg-slate-50 py-2"><dt className="text-[11px] text-slate-500">Fee</dt><dd className="font-semibold">{d.fee ? `৳${d.fee}` : "–"}</dd></div>
                  <div className="rounded-xl bg-brand-50 py-2"><dt className="text-[11px] text-brand-700">Learned pace</dt><dd className="font-semibold text-brand-800">{Number(d.avg_consult_min).toFixed(1)}m</dd></div>
                </dl>
                <div className="mt-5 flex gap-2">
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => setHoursFor(d)}><CalendarClock className="h-4 w-4" />Hours</Button>
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => setEditing(d)}><Pencil className="h-4 w-4" />Edit</Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Modal open={editing !== undefined} onClose={() => setEditing(undefined)} title={editing?.id ? "Edit doctor" : "Add doctor"}>
        {editing !== undefined && <DoctorForm doctor={editing} onClose={() => setEditing(undefined)} />}
      </Modal>
      <Modal open={!!hoursFor} onClose={() => setHoursFor(null)} title={`Weekly hours · ${hoursFor?.name ?? ""}`} description="Patients can book slots inside these shifts." wide>
        {hoursFor && <ScheduleEditor doctor={hoursFor} onClose={() => setHoursFor(null)} />}
      </Modal>
    </>
  );
}

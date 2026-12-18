"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { supabaseBrowser } from "@/lib/supabase/client";
import { notifyQueue } from "@/lib/client/actions";
import { errorMessage } from "@/lib/utils";
import { useClinic } from "./clinic-context";

export function AddPatientModal({ open, onClose, defaultDoctor }: { open: boolean; onClose: () => void; defaultDoctor?: string }) {
  const { doctors } = useClinic();
  const active = doctors.filter((d) => d.is_active);
  const [doctorId, setDoctorId] = useState(defaultDoctor ?? active[0]?.id ?? "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [reason, setReason] = useState("");
  const [priority, setPriority] = useState("0");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const p = Number(priority);
    const { data, error } = await supabaseBrowser().rpc("add_reception_visit", {
      p_doctor: doctorId || defaultDoctor, p_name: name, p_phone: phone, p_age: age ? Number(age) : null, p_reason: reason,
      p_priority: p, p_priority_reason: p === 2 ? "Urgent (front desk)" : p === 1 ? "Priority (front desk)" : null,
    });
    setLoading(false);
    if (error) return toast.error(errorMessage(error));
    toast.success(`Added with token ${data.token}`);
    notifyQueue(doctorId, "added", data.id);
    setName(""); setPhone(""); setAge(""); setReason(""); setPriority("0");
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title="Add patient to queue" description="For walk-ins at the desk or phone bookings for today.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Doctor">
          <Select value={doctorId || defaultDoctor} onChange={(e) => setDoctorId(e.target.value)}>
            {active.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.specialty}</option>)}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-[1fr_100px]">
          <Field label="Patient name"><Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus /></Field>
          <Field label="Age"><Input type="number" min={0} max={120} value={age} onChange={(e) => setAge(e.target.value)} /></Field>
        </div>
        <Field label="Mobile number" hint="Used for SMS alerts. Leave empty if the patient has no phone.">
          <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01711-000000" />
        </Field>
        <Field label="Reason for visit"><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Symptoms or purpose of visit" /></Field>
        <Field label="Priority">
          <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="0">Normal</option>
            <option value="1">Priority (senior, pregnant, young child, disability)</option>
            <option value="2">Urgent</option>
          </Select>
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>Add to queue</Button>
        </div>
      </form>
    </Modal>
  );
}

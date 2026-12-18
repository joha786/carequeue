"use client";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Visit, VisitStatus } from "@/lib/types";
import { errorMessage } from "@/lib/utils";

/** Tell the server to recompute the doctor's queue and send any due SMS alerts. */
export async function notifyQueue(doctorId: string, event: string, visitId?: string) {
  try {
    await fetch("/api/notify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ doctorId, event, visitId }),
    });
  } catch {
    /* alerts are best-effort */
  }
}

export async function setVisitStatus(v: Visit, status: VisitStatus) {
  const now = new Date().toISOString();
  const patch: Partial<Visit> = { status };
  if (status === "called") patch.called_at = now;
  if (status === "in_consult") { patch.started_at = now; if (!v.called_at) patch.called_at = now; }
  if (status === "done") { patch.finished_at = now; if (!v.started_at) patch.started_at = v.called_at ?? now; }
  if (status === "waiting") { patch.checked_in_at = v.checked_in_at ?? now; patch.called_at = null; }
  const { error } = await supabaseBrowser().from("visits").update(patch).eq("id", v.id);
  if (error) { toast.error(errorMessage(error)); return false; }
  notifyQueue(v.doctor_id, status, v.id);
  return true;
}

/** Finish whoever is with the doctor and call the next patient in line. */
export async function callNext(doctorId: string, current: Visit | undefined, next: Visit | undefined) {
  if (current) {
    const ok = await setVisitStatus(current, "done");
    if (!ok) return;
  }
  if (next) {
    await setVisitStatus(next, "called");
    toast.success(`Calling token ${next.token}: ${next.patient_name}`);
  } else {
    toast.info("No one else is waiting");
  }
}

export async function setPriority(v: Visit, priority: number, reason: string | null) {
  const { error } = await supabaseBrowser().from("visits").update({ priority, priority_reason: reason }).eq("id", v.id);
  if (error) return toast.error(errorMessage(error));
  notifyQueue(v.doctor_id, "priority", v.id);
}

export async function moveVisit(v: Visit, doctorId: string) {
  const { data, error } = await supabaseBrowser().rpc("move_visit", { p_visit: v.id, p_doctor: doctorId });
  if (error) return toast.error(errorMessage(error));
  toast.success(`Moved. New token ${data?.token}`);
  notifyQueue(doctorId, "moved", v.id);
  notifyQueue(v.doctor_id, "moved");
}

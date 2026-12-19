"use client";
import { useEffect, useState } from "react";
import { MessageSquareText, Smartphone } from "lucide-react";
import { PageHeader } from "@/components/dashboard/shell";
import { useClinic } from "@/components/dashboard/clinic-context";
import { Badge, Card, EmptyState } from "@/components/ui/card";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { NotificationRow } from "@/lib/types";
import { fmtDate, fmtTime } from "@/lib/utils";

const KIND: Record<string, string> = {
  booking_confirmed: "Booking confirmed", joined: "Joined queue", near: "Almost your turn", your_turn: "Your turn",
  leave_now: "Leave now", delay: "Delay update", reminder: "Reminder", break: "Doctor on break",
};

export default function Messages() {
  const { clinic } = useClinic();
  const [rows, setRows] = useState<NotificationRow[] | null>(null);

  useEffect(() => {
    const supabase = supabaseBrowser();
    const load = () => supabase.from("notifications").select("*").eq("clinic_id", clinic.id).order("created_at", { ascending: false }).limit(200)
      .then(({ data }) => setRows((data ?? []) as NotificationRow[]));
    load();
    const ch = supabase.channel(`notif-${clinic.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `clinic_id=eq.${clinic.id}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [clinic.id]);

  const simulated = rows?.some((r) => r.status === "simulated");

  return (
    <>
      <PageHeader title="Messages" description="Every SMS or WhatsApp alert CareQueue sends to patients, live." />
      {simulated && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
          <Smartphone className="mt-0.5 h-5 w-5 shrink-0" />
          <p>SMS messages are <b>simulated</b> because Twilio is not connected. Patients who tap &ldquo;Get free alerts on Telegram&rdquo; on their ticket still receive real messages on Telegram.</p>
        </div>
      )}
      <Card>
        {!rows ? (
          <div className="space-y-3 p-5">{[0, 1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />)}</div>
        ) : rows.length === 0 ? (
          <EmptyState icon={<MessageSquareText className="h-5 w-5" />} title="No messages yet">Alerts go out automatically when patients book, join, move up the line or when a doctor runs late.</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:gap-4">
                <div className="w-40 shrink-0">
                  <p className="text-sm font-semibold">{KIND[r.kind] ?? r.kind}</p>
                  <p className="text-xs text-slate-500">{fmtDate(r.created_at, clinic.timezone)} · {fmtTime(r.created_at, clinic.timezone)}</p>
                </div>
                <p className="flex-1 text-sm text-slate-700">{r.body}</p>
                <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
                  <span className="font-mono text-xs text-slate-500">{r.to_phone}</span>
                  <Badge tone={r.status === "failed" ? "rose" : r.channel === "telegram" ? "blue" : r.status === "sent" ? "green" : "slate"}>{r.channel} · {r.status}</Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

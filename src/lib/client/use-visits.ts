"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Visit } from "@/lib/types";

/** Today's visits for a clinic, kept live with Supabase Realtime. */
export function useTodayVisits(clinicId: string, date: string) {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabaseBrowser()
      .from("visits")
      .select("*")
      .eq("clinic_id", clinicId)
      .eq("visit_date", date)
      .order("token");
    setVisits((data ?? []) as Visit[]);
    setLoading(false);
  }, [clinicId, date]);

  useEffect(() => {
    load();
    const supabase = supabaseBrowser();
    const ch = supabase
      .channel(`visits-${clinicId}-${date}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "visits", filter: `clinic_id=eq.${clinicId}` }, () => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(load, 150);
      })
      .subscribe();
    // Re-render every 30 s so "minutes waiting" and ETAs stay fresh, and resync as a safety net.
    const iv = setInterval(() => { setTick((t) => t + 1); load(); }, 30000);
    return () => { supabase.removeChannel(ch); clearInterval(iv); };
  }, [clinicId, date, load]);

  return { visits, loading, reload: load, tick };
}

/**
 * Queue order used everywhere in the app (mirrors queue_for_doctor in SQL):
 * priority first, then booked slot time or arrival time, then token.
 */
export function orderQueue(list: Visit[]) {
  const key = (v: Visit) => new Date(v.scheduled_at ?? v.checked_in_at ?? v.created_at).getTime();
  return [...list].sort((a, b) => b.priority - a.priority || key(a) - key(b) || a.token - b.token);
}

export function etaFor(position: number, avg: number, current: Visit | undefined) {
  const elapsed = current ? (Date.now() - new Date(current.started_at ?? current.called_at ?? Date.now()).getTime()) / 60000 : 0;
  const remaining = current ? Math.max(avg - elapsed, 1) : 0;
  return Math.ceil(remaining + (position - 1) * avg);
}

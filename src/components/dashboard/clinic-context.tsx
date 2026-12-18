"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Clinic, Doctor, Staff } from "@/lib/types";
import { todayIn } from "@/lib/utils";

interface ClinicCtx {
  user: User;
  clinic: Clinic;
  staff: Staff;
  doctors: Doctor[];
  today: string;
  reloadDoctors: () => Promise<void>;
  reloadClinic: () => Promise<void>;
}

const Ctx = createContext<ClinicCtx | null>(null);

export function useClinic() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useClinic must be used inside ClinicProvider");
  return v;
}

export function ClinicProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<Omit<ClinicCtx, "reloadDoctors" | "reloadClinic" | "today"> | null>(null);

  const load = useCallback(async () => {
    const supabase = supabaseBrowser();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { router.replace("/login"); return; }
    const { data: staffRows } = await supabase.from("staff").select("*").eq("user_id", auth.user.id).order("created_at").limit(1);
    const staff = staffRows?.[0] as Staff | undefined;
    if (!staff) { router.replace("/onboarding"); return; }
    const [{ data: clinic }, { data: doctors }] = await Promise.all([
      supabase.from("clinics").select("*").eq("id", staff.clinic_id).single(),
      supabase.from("doctors").select("*").eq("clinic_id", staff.clinic_id).order("name"),
    ]);
    setState({ user: auth.user, staff, clinic: clinic as Clinic, doctors: (doctors ?? []) as Doctor[] });
  }, [router]);

  useEffect(() => { load(); }, [load]);

  // Keep doctor status and learned consult times live.
  useEffect(() => {
    if (!state?.clinic.id) return;
    const supabase = supabaseBrowser();
    const ch = supabase
      .channel(`doctors-${state.clinic.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "doctors", filter: `clinic_id=eq.${state.clinic.id}` }, async () => {
        const { data } = await supabase.from("doctors").select("*").eq("clinic_id", state.clinic.id).order("name");
        setState((s) => (s ? { ...s, doctors: (data ?? []) as Doctor[] } : s));
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [state?.clinic.id]);

  const value = useMemo<ClinicCtx | null>(() => {
    if (!state) return null;
    return {
      ...state,
      today: todayIn(state.clinic.timezone),
      reloadDoctors: async () => {
        const { data } = await supabaseBrowser().from("doctors").select("*").eq("clinic_id", state.clinic.id).order("name");
        setState((s) => (s ? { ...s, doctors: (data ?? []) as Doctor[] } : s));
      },
      reloadClinic: load,
    };
  }, [state, load]);

  if (!value) return <>{fallback}</>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

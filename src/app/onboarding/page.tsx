"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Building2, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { supabaseBrowser } from "@/lib/supabase/client";
import { createDefaultDoctors, seedDemoPatients } from "@/lib/client/demo";
import { errorMessage, slugify } from "@/lib/utils";

const TIMEZONES = ["Asia/Dhaka", "Asia/Kolkata", "Asia/Karachi", "Asia/Dubai", "Asia/Singapore", "Europe/London", "America/New_York", "UTC"];

export default function Onboarding() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [timezone, setTimezone] = useState("Asia/Dhaka");
  const [doctorName, setDoctorName] = useState("");
  const [specialty, setSpecialty] = useState("General Physician");
  const [demo, setDemo] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) setTimezone(tz);
    supabaseBrowser().from("staff").select("clinic_id").limit(1).then(({ data }) => {
      if (data?.length) router.replace("/dashboard");
    });
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const supabase = supabaseBrowser();
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Please sign in again");
      const { data: clinic, error } = await supabase
        .from("clinics")
        .insert({ owner_id: auth.user.id, name, slug: slugify(slug || name), address: address || null, phone: phone || null, timezone })
        .select()
        .single();
      if (error) throw error.code === "23505" ? new Error("That link is taken. Try another clinic link.") : error;
      await createDefaultDoctors(supabase, clinic.id, demo, doctorName ? { name: doctorName, specialty } : undefined);
      if (demo) await seedDemoPatients(supabase, clinic.id, timezone);
      toast.success("Your clinic is ready");
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh bg-mesh">
      <div className="mx-auto max-w-2xl px-5 py-10">
        <Logo />
        <div className="mt-10 animate-fade-up">
          <span className="inline-flex rounded-2xl bg-brand-600 p-3 text-white shadow-lg shadow-brand-600/30"><Building2 className="h-6 w-6" /></span>
          <h1 className="mt-5 text-3xl font-bold">Set up your clinic</h1>
          <p className="mt-2 text-slate-600">You can change all of this later in Settings.</p>
        </div>
        <Card className="mt-8 p-6 sm:p-8">
          <form onSubmit={submit} className="space-y-5">
            <Field label="Clinic name">
              <Input value={name} onChange={(e) => { setName(e.target.value); if (!slugTouched) setSlug(slugify(e.target.value)); }} placeholder="City Care Medical Centre" required />
            </Field>
            <Field label="Booking link" hint="Patients book and join the queue at this address.">
              <div className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/15">
                <span className="pl-3.5 text-sm text-slate-500">/c/</span>
                <input className="h-11 flex-1 bg-transparent px-1 text-sm outline-none" value={slug}
                  onChange={(e) => { setSlugTouched(true); setSlug(slugify(e.target.value)); }} placeholder="city-care" required minLength={3} />
              </div>
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Phone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+880 1711-000000" /></Field>
              <Field label="Time zone">
                <Select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                  {[...new Set([timezone, ...TIMEZONES])].map((t) => <option key={t}>{t}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Address"><Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House 12, Road 5, Dhanmondi, Dhaka" /></Field>

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50/60 p-4">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-brand-600" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
              <span>
                <span className="flex items-center gap-1.5 font-semibold text-brand-900"><Sparkles className="h-4 w-4" /> Fill with demo data</span>
                <span className="mt-0.5 block text-sm text-brand-800/80">Adds three doctors with weekly hours and a realistic morning of patients, so you can try every screen right away.</span>
              </span>
            </label>

            {!demo && (
              <div className="grid gap-5 rounded-2xl border border-slate-200 p-4 sm:grid-cols-2">
                <Field label="First doctor"><Input value={doctorName} onChange={(e) => setDoctorName(e.target.value)} placeholder="Dr. Tanvir Ahmed" /></Field>
                <Field label="Specialty"><Input value={specialty} onChange={(e) => setSpecialty(e.target.value)} /></Field>
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" loading={loading}>Create clinic</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

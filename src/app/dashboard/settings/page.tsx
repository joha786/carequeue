"use client";
import { useEffect, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { toast } from "sonner";
import { Copy, Download, ExternalLink, Sparkles, Trash2, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/dashboard/shell";
import { useClinic } from "@/components/dashboard/clinic-context";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { supabaseBrowser } from "@/lib/supabase/client";
import { seedDemoPatients } from "@/lib/client/demo";
import type { Staff } from "@/lib/types";
import { errorMessage } from "@/lib/utils";

function ShareCard({ title, description, path }: { title: string; description: string; path: string }) {
  const [url, setUrl] = useState(path);
  useEffect(() => { setUrl(`${window.location.origin}${path}`); }, [path]);
  const id = `qr-${path.replace(/\W/g, "")}`;
  return (
    <div className="flex flex-col items-center rounded-2xl border border-slate-200 p-5 text-center">
      <div className="rounded-2xl bg-white p-3 shadow-soft ring-1 ring-slate-100">
        <QRCodeCanvas id={id} value={url} size={148} level="M" fgColor="#0f172a" marginSize={1} />
      </div>
      <p className="mt-4 font-semibold">{title}</p>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
      <p className="mt-2 max-w-full truncate font-mono text-xs text-slate-400">{url}</p>
      <div className="mt-3 flex gap-1.5">
        <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(url); toast.success("Link copied"); }}><Copy className="h-3.5 w-3.5" />Copy</Button>
        <Button size="sm" variant="outline" onClick={() => {
          const c = document.getElementById(id) as HTMLCanvasElement | null;
          if (!c) return;
          const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `${title.toLowerCase().replace(/\s+/g, "-")}-qr.png`; a.click();
        }}><Download className="h-3.5 w-3.5" />QR</Button>
        <a href={path} target="_blank" className="inline-flex h-8 items-center rounded-lg px-2 text-slate-500 hover:bg-slate-100"><ExternalLink className="h-3.5 w-3.5" /></a>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { clinic, staff, doctors, reloadClinic } = useClinic();
  const isAdmin = staff.role === "admin";
  const [f, setF] = useState({ name: clinic.name, address: clinic.address ?? "", phone: clinic.phone ?? "", about: clinic.about ?? "", near_alert_positions: String(clinic.near_alert_positions) });
  const [saving, setSaving] = useState(false);
  const [team, setTeam] = useState<Staff[]>([]);
  const [invite, setInvite] = useState({ email: "", role: "receptionist", doctor_id: "" });
  const [seeding, setSeeding] = useState(false);

  const loadTeam = () => supabaseBrowser().from("staff").select("*").eq("clinic_id", clinic.id).order("created_at").then(({ data }) => setTeam((data ?? []) as Staff[]));
  useEffect(() => { loadTeam(); }, [clinic.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabaseBrowser().from("clinics").update({
      name: f.name, address: f.address || null, phone: f.phone || null, about: f.about || null, near_alert_positions: Number(f.near_alert_positions) || 3,
    }).eq("id", clinic.id);
    setSaving(false);
    if (error) return toast.error(errorMessage(error));
    toast.success("Settings saved");
    reloadClinic();
  }

  async function addStaff(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabaseBrowser().rpc("add_staff_by_email", { p_clinic: clinic.id, p_email: invite.email, p_role: invite.role, p_doctor: invite.doctor_id || null });
    if (error) return toast.error(errorMessage(error));
    toast.success("Team member added");
    setInvite({ email: "", role: "receptionist", doctor_id: "" });
    loadTeam();
  }

  return (
    <>
      <PageHeader title="Settings" description="Clinic details, links to share with patients, and your team." />
      <Card className="mb-6">
        <CardHeader title="Share with patients" description="Print the QR codes and put them at the entrance and reception desk." />
        <div className="grid gap-4 p-5 md:grid-cols-3">
          <ShareCard title="Booking page" description="Book a slot or join today's queue" path={`/c/${clinic.slug}`} />
          <ShareCard title="Walk-in check-in" description="Put this QR at the clinic door" path={`/c/${clinic.slug}?mode=walkin`} />
          <ShareCard title="Waiting-room TV" description="Open on any smart TV or screen" path={`/display/${clinic.slug}`} />
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Clinic details" />
          <form onSubmit={save} className="space-y-4 p-5">
            <Field label="Clinic name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} disabled={!isAdmin} required /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Phone"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} disabled={!isAdmin} /></Field>
              <Field label="Alert patients when they are" hint="positions away from their turn">
                <Select value={f.near_alert_positions} onChange={(e) => setF({ ...f, near_alert_positions: e.target.value })} disabled={!isAdmin}>
                  {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Address"><Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} disabled={!isAdmin} /></Field>
            <Field label="About the clinic" hint="Shown on your booking page"><Textarea value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} disabled={!isAdmin} /></Field>
            <p className="text-xs text-slate-500">Time zone: {clinic.timezone} · Link: /c/{clinic.slug}</p>
            {isAdmin && <Button type="submit" loading={saving}>Save changes</Button>}
          </form>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Team" description="Receptionists and doctors who can run the queue." />
            <ul className="divide-y divide-slate-100">
              {team.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{t.email ?? t.user_id}</p>
                    {t.doctor_id && <p className="text-xs text-slate-500">{doctors.find((d) => d.id === t.doctor_id)?.name}</p>}
                  </div>
                  <Badge tone={t.role === "admin" ? "brand" : t.role === "doctor" ? "blue" : "slate"}>{t.role}</Badge>
                  {isAdmin && t.user_id !== staff.user_id && (
                    <button className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      onClick={async () => { await supabaseBrowser().from("staff").delete().eq("id", t.id); loadTeam(); }}><Trash2 className="h-4 w-4" /></button>
                  )}
                </li>
              ))}
            </ul>
            {isAdmin && (
              <form onSubmit={addStaff} className="space-y-3 border-t border-slate-100 p-5">
                <p className="text-sm text-slate-600">They need to create a CareQueue account first, then add them by email here.</p>
                <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
                  <Input type="email" placeholder="colleague@clinic.com" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} required />
                  <Select value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })}>
                    <option value="receptionist">Receptionist</option><option value="doctor">Doctor</option><option value="admin">Admin</option>
                  </Select>
                </div>
                {invite.role === "doctor" && (
                  <Select value={invite.doctor_id} onChange={(e) => setInvite({ ...invite, doctor_id: e.target.value })}>
                    <option value="">Link to doctor profile…</option>
                    {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </Select>
                )}
                <Button type="submit" variant="secondary"><UserPlus className="h-4 w-4" />Add to team</Button>
              </form>
            )}
          </Card>
          <Card className="p-5">
            <p className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-brand-600" />Demo mode</p>
            <p className="mt-1 text-sm text-slate-500">Add a realistic set of patients to today&apos;s queue, useful for showing CareQueue to someone.</p>
            <Button className="mt-3" variant="outline" loading={seeding} onClick={async () => {
              setSeeding(true);
              try { await seedDemoPatients(supabaseBrowser(), clinic.id, clinic.timezone); toast.success("Demo patients added"); }
              catch (e) { toast.error(errorMessage(e).includes("duplicate") ? "Demo patients are already in today's queue" : errorMessage(e)); }
              setSeeding(false);
            }}>Add demo patients</Button>
          </Card>
        </div>
      </div>
    </>
  );
}

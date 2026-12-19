import { Logo } from "@/components/logo";
import { CreditLine } from "@/components/site-footer";
import { Activity, BellRing, Brain } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm animate-fade-up">{children}</div>
        </div>
        <CreditLine />
      </div>
      <div className="relative hidden overflow-hidden bg-slate-950 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_30%_20%,rgba(39,188,170,0.35),transparent),radial-gradient(50%_50%_at_80%_80%,rgba(99,102,241,0.25),transparent)]" />
        <div className="absolute inset-0 bg-grid opacity-[0.15] invert" />
        <div className="relative flex h-full flex-col justify-end p-14 text-white">
          <div className="space-y-4">
            {[
              { icon: Activity, t: "Live queue", d: "Bookings and walk-ins in one fair line" },
              { icon: Brain, t: "Learns each doctor's pace", d: "Wait estimates that improve every day" },
              { icon: BellRing, t: "Leave-now alerts", d: "Patients arrive just in time" },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
                <span className="rounded-xl bg-brand-500/20 p-2.5 text-brand-300"><Icon className="h-5 w-5" /></span>
                <div><p className="font-semibold">{t}</p><p className="text-sm text-slate-400">{d}</p></div>
              </div>
            ))}
          </div>
          <p className="mt-10 max-w-md font-display text-3xl font-bold leading-tight">&ldquo;The waiting room is quiet now. Patients show up when the doctor is ready.&rdquo;</p>
        </div>
      </div>
    </div>
  );
}

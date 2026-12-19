"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  BarChart3, ExternalLink, LayoutDashboard, ListOrdered, LogOut, Menu, MessageSquareText, Monitor, Settings, Stethoscope, UserRound, X,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { AUTHOR, SITE } from "@/lib/site";
import { Spinner } from "@/components/ui/card";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn, initials } from "@/lib/utils";
import { ClinicProvider, useClinic } from "./clinic-context";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/queue", label: "Live queue", icon: ListOrdered },
  { href: "/dashboard/doctor", label: "Doctor room", icon: Stethoscope },
  { href: "/dashboard/doctors", label: "Doctors & hours", icon: UserRound },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/messages", label: "Messages", icon: MessageSquareText },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  const router = useRouter();
  const { clinic, user, staff } = useClinic();
  const name = (user.user_metadata?.full_name as string) || user.email || "";

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-4 pt-6"><Logo href="/dashboard" light /></div>
      <div className="mx-3 mb-4 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
        <p className="truncate text-sm font-semibold text-white">{clinic.name}</p>
        <p className="truncate text-xs text-slate-400">/c/{clinic.slug}</p>
      </div>
      <nav className="flex-1 space-y-0.5 px-3">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = href === "/dashboard" ? path === href : path.startsWith(href);
          return (
            <Link key={href} href={href} onClick={onNavigate}
              className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                active ? "bg-brand-500/15 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white")}>
              <Icon className={cn("h-[18px] w-[18px]", active && "text-brand-300")} />
              {label}
              {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-300" />}
            </Link>
          );
        })}
        <div className="px-3 pb-2 pt-6 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Public pages</div>
        <a href={`/c/${clinic.slug}`} target="_blank" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 hover:bg-white/5 hover:text-white">
          <ExternalLink className="h-[18px] w-[18px]" /> Booking page
        </a>
        <a href={`/display/${clinic.slug}`} target="_blank" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 hover:bg-white/5 hover:text-white">
          <Monitor className="h-[18px] w-[18px]" /> Waiting-room TV
        </a>
      </nav>
      <div className="m-3 flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-sm font-bold text-white">{initials(name) || "U"}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">{name}</p>
          <p className="text-xs capitalize text-slate-400">{staff.role}</p>
        </div>
        <button title="Sign out" className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          onClick={async () => { await supabaseBrowser().auth.signOut(); router.replace("/login"); router.refresh(); }}>
          <LogOut className="h-4 w-4" />
        </button>
      </div>
      <p className="px-5 pb-4 text-[11px] text-slate-500">
        © {SITE.year} {AUTHOR.name} · <a href="/about" target="_blank" className="hover:text-slate-300">About</a>
      </p>
    </div>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-slate-950 lg:block"><Sidebar /></aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-slate-950 animate-fade-up">
            <button className="absolute right-3 top-6 rounded-lg p-1.5 text-slate-400" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
      <div className="lg:pl-64">
        <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"><Menu className="h-5 w-5" /></button>
          <Logo href="/dashboard" />
        </div>
        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <ClinicProvider fallback={<div className="grid min-h-dvh place-items-center"><Spinner label="Opening your clinic" /></div>}>
      <Frame>{children}</Frame>
    </ClinicProvider>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

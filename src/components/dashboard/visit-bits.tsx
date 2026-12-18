"use client";
import { AlertTriangle, CalendarCheck, Footprints, PhoneCall, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/card";
import type { Visit } from "@/lib/types";
import { cn } from "@/lib/utils";

export function TokenChip({ token, color, size = "md", className }: { token: number; color?: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const sizes = { sm: "h-8 min-w-10 text-xs", md: "h-10 min-w-12 text-sm", lg: "h-16 min-w-20 text-2xl" };
  return (
    <span className={cn("inline-grid place-items-center rounded-xl px-2 font-mono font-bold text-white shadow-sm", sizes[size], className)}
      style={{ backgroundColor: color ?? "#0f172a" }}>
      {String(token).padStart(2, "0")}
    </span>
  );
}

export function SourceBadge({ v }: { v: Visit }) {
  if (v.source === "booking") return <Badge tone="blue"><CalendarCheck className="h-3 w-3" />Booked</Badge>;
  if (v.source === "walkin") return <Badge tone="slate"><Footprints className="h-3 w-3" />Walk-in</Badge>;
  return <Badge tone="violet"><PhoneCall className="h-3 w-3" />Front desk</Badge>;
}

export function PriorityBadge({ v }: { v: Visit }) {
  if (v.priority === 2) return <Badge tone="rose"><ShieldAlert className="h-3 w-3" />Urgent</Badge>;
  if (v.priority === 1) return <Badge tone="amber">{v.priority_reason ?? "Priority"}</Badge>;
  return null;
}

export function RiskBadge({ v }: { v: Visit }) {
  if (v.no_show_risk == null || v.no_show_risk < 0.3) return null;
  return <Badge tone="amber" className="ring-amber-300"><AlertTriangle className="h-3 w-3" />No-show risk {Math.round(v.no_show_risk * 100)}%</Badge>;
}

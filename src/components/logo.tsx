import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("h-8 w-8", className)} aria-hidden>
      <defs>
        <linearGradient id="cq-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#27bcaa" />
          <stop offset="1" stopColor="#0a8078" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#cq-g)" />
      <path d="M13 9h6v4h4v6h-4v4h-6v-4H9v-6h4z" fill="white" opacity="0.95" />
      <circle cx="24.5" cy="24.5" r="3.5" fill="#fbbf24" stroke="white" strokeWidth="1.5" />
    </svg>
  );
}

export function Logo({ className, href = "/", light }: { className?: string; href?: string; light?: boolean }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className={cn("font-display text-lg font-bold tracking-tight", light ? "text-white" : "text-slate-900")}>
        Care<span className={light ? "text-brand-300" : "text-brand-600"}>Queue</span>
      </span>
    </Link>
  );
}

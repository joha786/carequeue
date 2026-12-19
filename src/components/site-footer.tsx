import Link from "next/link";
import { Globe, Mail } from "lucide-react";

function Github({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}

function Linkedin({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  );
}
import { Logo } from "@/components/logo";
import { AUTHOR, SITE, copyrightLine } from "@/lib/site";

export function AuthorLinks({ className = "" }: { className?: string }) {
  const links = [
    { href: AUTHOR.github, label: "GitHub", icon: Github },
    { href: AUTHOR.linkedin, label: "LinkedIn", icon: Linkedin },
    { href: AUTHOR.portfolio, label: "Portfolio", icon: Globe },
    { href: AUTHOR.email ? `mailto:${AUTHOR.email}` : "", label: "Email", icon: Mail },
  ].filter((l) => l.href);
  return (
    <div className={`flex items-center gap-1 ${className}`}>
      {links.map(({ href, label, icon: Icon }) => (
        <a key={label} href={href} target={href.startsWith("mailto:") ? undefined : "_blank"} rel="noreferrer" aria-label={label} title={label}
          className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900">
          <Icon className="h-4 w-4" />
        </a>
      ))}
    </div>
  );
}

/** Full footer for the landing and About pages. */
export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-sm text-sm text-slate-500">{SITE.tagline}. One live queue for booked and walk-in patients, with alerts that tell patients exactly when to leave home.</p>
          <AuthorLinks className="-ml-2 mt-4" />
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-900">Product</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-500">
            <li><Link href="/#features" className="hover:text-slate-900">Features</Link></li>
            <li><Link href="/#compare" className="hover:text-slate-900">Why CareQueue</Link></li>
            <li><Link href="/signup" className="hover:text-slate-900">Create a clinic</Link></li>
            <li><Link href="/login" className="hover:text-slate-900">Staff sign in</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-900">Project</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-500">
            <li><Link href="/about" className="hover:text-slate-900">About &amp; credits</Link></li>
            <li><a href={SITE.repo} target="_blank" rel="noreferrer" className="hover:text-slate-900">Source code</a></li>
            <li><Link href="/about#privacy" className="hover:text-slate-900">Privacy &amp; disclaimer</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-100">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-5 py-5 text-xs text-slate-500 sm:flex-row sm:px-8">
          <p>{copyrightLine()}</p>
          <p>Designed &amp; built by <a href={AUTHOR.portfolio || AUTHOR.github} target="_blank" rel="noreferrer" className="font-semibold text-slate-700 hover:text-brand-700">{AUTHOR.name}</a> · Next.js &amp; Supabase</p>
        </div>
      </div>
    </footer>
  );
}

/** One-line credit for patient pages and the TV screen. */
export function CreditLine({ dark = false }: { dark?: boolean }) {
  return (
    <p className={`text-center text-xs ${dark ? "text-slate-500" : "text-slate-400"}`}>
      <Link href="/" className="hover:underline">{SITE.name}</Link> · {copyrightLine().replace(" All rights reserved.", "")} ·{" "}
      <Link href="/about" className="hover:underline">About</Link>
    </p>
  );
}

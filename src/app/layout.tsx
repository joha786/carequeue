import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { AUTHOR, SITE } from "@/lib/site";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: ["500", "600", "700", "800"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const description =
  "One live queue for booked and walk-in patients, wait times predicted from each doctor's real pace, and alerts that tell patients exactly when to leave home.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || SITE.url),
  title: { default: `${SITE.name}: ${SITE.tagline.toLowerCase()}`, template: `%s · ${SITE.name}` },
  description,
  applicationName: SITE.name,
  authors: [{ name: AUTHOR.name, url: AUTHOR.portfolio || AUTHOR.github }],
  creator: AUTHOR.name,
  publisher: AUTHOR.name,
  keywords: ["clinic queue", "doctor appointment", "patient queue management", "Next.js", "Supabase", "Bangladesh", "telemedicine"],
  openGraph: { type: "website", siteName: SITE.name, title: `${SITE.name}: ${SITE.tagline}`, description, url: "/" },
  twitter: { card: "summary_large_image", title: `${SITE.name}: ${SITE.tagline}`, description },
};

export const viewport: Viewport = { themeColor: "#0a8078" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable} ${mono.variable}`}>
      <body className="min-h-dvh font-sans">
        {children}
        <Toaster richColors position="top-right" closeButton />
      </body>
    </html>
  );
}

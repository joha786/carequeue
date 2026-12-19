"use client";
import { Copy, ExternalLink, QrCode } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { PageHeader } from "@/components/dashboard/shell";
import { QueueBoard } from "@/components/dashboard/queue-board";
import { useClinic } from "@/components/dashboard/clinic-context";
import { buttonClass } from "@/components/ui/button";

export default function QueuePage() {
  const { clinic } = useClinic();
  const path = `/c/${clinic.slug}?mode=walkin`;
  return (
    <>
      <PageHeader
        title="Live queue"
        description="Everything updates live across reception, doctors, the TV screen and patients' phones."
        actions={
          <>
            <button className={buttonClass("outline")} onClick={() => { navigator.clipboard.writeText(window.location.origin + path); toast.success("Patient link copied. Share it or put it on a poster."); }}>
              <Copy className="h-4 w-4" />Copy patient link
            </button>
            <a href={path} target="_blank" className={buttonClass("outline")}><ExternalLink className="h-4 w-4" />Patient page</a>
            <Link href="/dashboard/settings" className={buttonClass("outline")}><QrCode className="h-4 w-4" />QR codes</Link>
          </>
        }
      />
      <QueueBoard />
    </>
  );
}

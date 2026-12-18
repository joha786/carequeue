"use client";
import { PageHeader } from "@/components/dashboard/shell";
import { QueueBoard } from "@/components/dashboard/queue-board";

export default function QueuePage() {
  return (
    <>
      <PageHeader title="Live queue" description="Everything updates live across reception, doctors, the TV screen and patients' phones." />
      <QueueBoard />
    </>
  );
}

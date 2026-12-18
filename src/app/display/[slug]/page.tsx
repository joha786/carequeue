import { Suspense } from "react";
import { DisplayBoard } from "@/components/public/display-board";

export const metadata = { title: "Waiting room" };

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-slate-950" />}>
      <DisplayBoard params={params} />
    </Suspense>
  );
}

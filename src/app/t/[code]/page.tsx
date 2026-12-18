import { Suspense } from "react";
import { Spinner } from "@/components/ui/card";
import { TicketView } from "@/components/public/ticket-view";

export const metadata = { title: "Your place in line" };

export default function Page({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={<Spinner label="Loading your ticket" />}>
      <TicketView params={params} />
    </Suspense>
  );
}

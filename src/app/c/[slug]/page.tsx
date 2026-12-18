import { Suspense } from "react";
import { Spinner } from "@/components/ui/card";
import { ClinicPublic } from "@/components/public/clinic-public";

export const metadata = { title: "Book a visit" };

export default function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ mode?: string }> }) {
  return (
    <Suspense fallback={<Spinner label="Loading clinic" />}>
      <ClinicPublic params={params} searchParams={searchParams} />
    </Suspense>
  );
}

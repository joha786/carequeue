import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";
import { runQueueAlerts } from "@/lib/server/queue-alerts";

/** Staff screens call this after any queue change. It sends whatever SMS alerts are now due. */
export async function POST(req: NextRequest) {
  const { doctorId, event, visitId } = (await req.json().catch(() => ({}))) as { doctorId?: string; event?: string; visitId?: string };
  if (!doctorId || !event) return NextResponse.json({ error: "doctorId and event are required" }, { status: 400 });

  // Only staff of this doctor's clinic may trigger alerts (RLS hides other clinics' doctors).
  const supabase = await supabaseServer();
  const { data: doctor } = await supabase.from("doctors").select("id").eq("id", doctorId).maybeSingle();
  if (!doctor) return NextResponse.json({ error: "Not allowed" }, { status: 403 });

  try {
    const result = await runQueueAlerts(supabaseAdmin(), doctorId, event, visitId);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { triage } from "@/lib/server/triage";

export async function POST(req: NextRequest) {
  const { visitId } = (await req.json().catch(() => ({}))) as { visitId?: string };
  if (!visitId) return NextResponse.json({ error: "visitId is required" }, { status: 400 });

  // Runs as the signed-in staff member, so Row Level Security limits access to their clinic.
  const supabase = await supabaseServer();
  const { data: visit } = await supabase.from("visits").select("id, reason, patient_age, ai_summary").eq("id", visitId).maybeSingle();
  if (!visit) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (visit.ai_summary) return NextResponse.json({ summary: visit.ai_summary });
  if (!visit.reason) return NextResponse.json({ error: "No symptoms to summarise" }, { status: 400 });

  const summary = await triage(visit.reason, visit.patient_age);
  await supabase.from("visits").update({ ai_summary: summary }).eq("id", visitId);
  return NextResponse.json({ summary });
}

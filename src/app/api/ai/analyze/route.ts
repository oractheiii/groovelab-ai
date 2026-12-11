import { NextRequest, NextResponse } from "next/server";
import { Groove } from "@/lib/types/music";
import { analyzeGrooveMetrics } from "@/lib/analyzer/grooveAnalyzer";
import { analyzeGrooveWithGemini } from "@/lib/ai/geminiClient";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const groove = body?.groove as Groove | undefined;
    if (!groove || !Array.isArray(groove.notes) || !groove.timeSignature) {
      return NextResponse.json(
        { error: "A valid groove object with notes and timeSignature is required." },
        { status: 400 }
      );
    }

    const metrics = analyzeGrooveMetrics(groove);
    const analysis = await analyzeGrooveWithGemini(groove, metrics);

    return NextResponse.json({
      metrics,
      analysis,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Groove analysis failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

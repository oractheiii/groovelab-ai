import { NextRequest, NextResponse } from "next/server";
import { GenerateRequestSchema } from "@/lib/schemas/drumSchemas";
import { generateLocalGrooveVariations } from "@/lib/generator/localGenerator";
import { generateGroovesWithGemini } from "@/lib/ai/geminiClient";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = GenerateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid groove generation parameters.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const config = parsed.data;

    if (config.engineMode === "local") {
      const variations = generateLocalGrooveVariations(config);
      return NextResponse.json({
        variations,
        usedFallback: false,
        engine: "local",
      });
    }

    const aiResult = await generateGroovesWithGemini(config);
    return NextResponse.json({
      variations: aiResult.variations,
      usedFallback: aiResult.usedFallback,
      fallbackReason: aiResult.fallbackReason,
      model: aiResult.model,
      engine: aiResult.usedFallback ? "local-fallback" : config.engineMode,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate drum grooves.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

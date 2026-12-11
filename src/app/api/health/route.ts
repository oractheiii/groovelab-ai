import { NextResponse } from "next/server";
import { getGeminiModelName, isGeminiConfigured } from "@/lib/ai/geminiClient";

export async function GET() {
  return NextResponse.json({
    ok: true,
    geminiConfigured: isGeminiConfigured(),
    model: getGeminiModelName(),
  });
}

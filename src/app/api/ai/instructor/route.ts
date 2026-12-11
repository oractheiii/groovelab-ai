import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { getGeminiModelName, isGeminiConfigured } from "@/lib/ai/geminiClient";

export async function POST(req: NextRequest) {
  try {
    const { topic, question, bpm, timeSignature } = await req.json();
    if (!question || typeof question !== "string") {
      return NextResponse.json({ error: "Question is required." }, { status: 400 });
    }

    if (!isGeminiConfigured()) {
      return NextResponse.json({
        source: "local",
        answer:
          `Offline Instructor Note (${topic || "Drum Programming"}): Focus on locking your primary kick accents to the bass guitar's root transients while maintaining a clear 3-tier velocity contour (Accents 110–122, Main Pulse 76–96, Ghost Notes 28–46). ` +
          `At ${bpm || 120} BPM in ${timeSignature || "4/4"}, try auditioning your groove with the metronome enabled and nudging snare backbeats +6 to +12 ticks behind the beat in the Velocity & Timing Editor, then export using the Superior Drummer 3 profile into REAPER. (Configure GEMINI_API_KEY in .env.local for live AI coaching.)`,
      });
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
    const response = await ai.models.generateContent({
      model: getGeminiModelName(),
      contents: `You are an elite drum instructor, bass rhythm specialist, and Superior Drummer 3 MIDI programmer.
Topic: ${topic || "General Drum Programming"}
Current Studio Context: ${bpm || 120} BPM, ${timeSignature || "4/4"}
Student Question: ${question}

Give a concise, deeply practical musical answer (under 200 words) with concrete MIDI velocities, tick/subdivision guidance, and bass interaction advice.`,
    });

    return NextResponse.json({
      source: "gemini",
      answer: response.text || "Try sculpting dynamic velocity layers and checking kick-to-bass alignment.",
    });
  } catch (err) {
    return NextResponse.json(
      {
        source: "local",
        answer:
          "Live AI instructor temporarily unavailable. Focus on dynamic velocity separation (ghost notes 30–46, accents 110–122) and test your groove in Drum Studio with soloed Kick + Snare first.",
        error: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 200 }
    );
  }
}

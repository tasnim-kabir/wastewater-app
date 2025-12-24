import { NextResponse } from "next/server";

function extractJson(text: string): string {
  if (!text) return "";

  // Remove markdown code fences if present
  let cleaned = text
    .replace(/```json\s*/gi, "")
    .replace(/```/g, "")
    .trim();

  // If it's already pure JSON, return it
  if (cleaned.startsWith("{") && cleaned.endsWith("}")) return cleaned;

  // Otherwise, try to extract the first JSON object in the text
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (match && match[0]) return match[0].trim();

  return cleaned;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const problem = body?.problem;

    if (!problem || typeof problem !== "string" || !problem.trim()) {
      return NextResponse.json({ error: "Missing problem" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Server misconfigured: GEMINI_API_KEY missing" },
        { status: 500 }
      );
    }

    const url =
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" +
      encodeURIComponent(apiKey);

    const prompt = [
      "You are a wastewater math tutor.",
      "Solve the user's problem step-by-step.",
      "Return ONLY raw JSON (no markdown, no code fences, no extra text).",
      "Schema:",
      "{",
      '  "formulaUsed": "string",',
      '  "steps": ["string", "string", "..."],',
      '  "finalAnswer": "string"',
      "}",
      "",
      "User problem:",
      problem,
    ].join("\n");

    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    });

    if (!resp.ok) {
      const text = await resp.text();
      return NextResponse.json(
        { error: "Gemini API error", detail: text },
        { status: 502 }
      );
    }

    const data = await resp.json();
    const modelText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

    const jsonText = extractJson(modelText);

    let parsed: any;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      return NextResponse.json(
        { error: "Model did not return valid JSON", raw: modelText },
        { status: 502 }
      );
    }

    if (
      !parsed ||
      typeof parsed.formulaUsed !== "string" ||
      !Array.isArray(parsed.steps) ||
      typeof parsed.finalAnswer !== "string"
    ) {
      return NextResponse.json(
        { error: "Invalid response shape", raw: parsed },
        { status: 502 }
      );
    }

    return NextResponse.json(parsed);
  } catch (err: any) {
    return NextResponse.json(
      { error: "Server error", detail: String(err?.message ?? err) },
      { status: 500 }
    );
  }
}

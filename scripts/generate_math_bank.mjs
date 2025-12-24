import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

const OUT_DIR = path.join(process.cwd(), "data");
const OUT_FILE = path.join(OUT_DIR, "math-problems.json");

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
  console.error("Missing GEMINI_API_KEY");
  process.exit(1);
}

const PLAN = [
  { topic: "Unit Conversions", count: 50 },
  { topic: "Detention Time", count: 50 },
  { topic: "Flow & Volume", count: 50 },
  { topic: "Loading (lb/day)", count: 50 },
  { topic: "Chemical Dosing", count: 50 },
  { topic: "Pumps & Horsepower", count: 50 }
];

const MODEL_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" +
  encodeURIComponent(API_KEY);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const Schema = z.object({
  id: z.string(),
  topic: z.string(),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  prompt: z.string().min(20),
  expectedFormula: z.string(),
  answer: z.object({
    finalValue: z.number(),
    unit: z.string()
  }),
  solutionSteps: z.array(z.string()).min(2),
  tags: z.array(z.string()).default([])
});

function clean(t) {
  return String(t || "").replace(/```json|```/g, "").trim();
}

async function generateOne(topic, difficulty, id) {
  const prompt = [
    "Generate ONE wastewater operator exam math problem.",
    "Return ONLY raw JSON. No markdown.",
    "Schema:",
    "{",
    `  "id": "${id}",`,
    `  "topic": "${topic}",`,
    `  "difficulty": "${difficulty}",`,
    '  "prompt": "string",',
    '  "expectedFormula": "string",',
    '  "answer": { "finalValue": number, "unit": "string" },',
    '  "solutionSteps": ["string", "..."],',
    '  "tags": ["string", "..."]',
    "}"
  ].join("\n");

  const res = await fetch(MODEL_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
  });

  if (!res.ok) throw new Error(await res.text());

  const data = await res.json();
  const raw = clean(data.candidates[0].content.parts[0].text);
  const parsed = JSON.parse(raw);

  parsed.id = id;
  parsed.topic = topic;
  parsed.difficulty = difficulty;

  return Schema.parse(parsed);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const results = [];
  let index = 1;

  for (const block of PLAN) {
    for (let i = 0; i < block.count; i++) {
      const id = `math-${String(index).padStart(4, "0")}`;
      const difficulty = i % 3 === 0 ? "Easy" : i % 3 === 1 ? "Medium" : "Hard";

      const p = await generateOne(block.topic, difficulty, id);
      results.push(p);
      console.log(`OK ${id}`);
      index++;
      await sleep(800);
    }
  }

  fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2));
  console.log(`Saved ${results.length} problems`);
}

main();



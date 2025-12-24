"use client";

import React, { useState } from "react";
import Tesseract from "tesseract.js";

type MathSolution = {
  formulaUsed: string;
  steps: string[];
  finalAnswer: string;
};

const WASTEWATER_FORMULAS: { name: string; formula: string }[] = [
  { name: "Flow (Q)", formula: "Q = A × V" },
  { name: "Detention Time", formula: "t = V / Q" },
  { name: "Loading (Mass/Day)", formula: "lb/day = MG/L × MGD × 8.34" },
  { name: "Percent Removal", formula: "% = ((Influent - Effluent) / Influent) × 100" },
  { name: "Volume (Rectangular)", formula: "V = L × W × D" },
  { name: "ft³ → gallons", formula: "gal = ft³ × 7.48" },
];

export default function MathTutor() {
  const [problem, setProblem] = useState<string>("");
  const [solution, setSolution] = useState<MathSolution | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const [imageFileName, setImageFileName] = useState<string>("");
  const [ocrStatus, setOcrStatus] = useState<string>("");

  const handleReset = () => {
    setProblem("");
    setSolution(null);
    setLoading(false);
    setImageFileName("");
    setOcrStatus("");
  };

  const handleSolveText = async (text: string) => {
    const cleaned = (text || "").trim();
    if (!cleaned) return;

    setLoading(true);
    setSolution(null);

    try {
      const res = await fetch("/api/solve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problem: cleaned }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to solve problem.");

      setSolution(data as MathSolution);
    } catch (err: any) {
      console.error(err);
      alert(err?.message ?? "Failed to solve problem. Please try again.");
    } finally {
      setLoading(false);
      setOcrStatus("");
    }
  };

  const handleSolve = async () => {
    await handleSolveText(problem);
  };

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setProblem(text);
    } catch {
      alert("Clipboard access blocked by browser. Please paste manually (Ctrl+V).");
    }
  };

  // OCR + auto-solve
  const handleImageSolve = async (file: File) => {
    try {
      setLoading(true);
      setSolution(null);
      setOcrStatus("Reading image (OCR)...");

      const { data } = await Tesseract.recognize(file, "eng", {
        logger: (m) => {
          // Update progress text if available
          if (m?.status) {
            const pct = typeof m.progress === "number" ? ` ${(m.progress * 100).toFixed(0)}%` : "";
            setOcrStatus(`${m.status}${pct}`);
          }
        },
      });

      const extractedRaw = (data?.text || "").trim();

      // Basic cleanup for better solve rate
      const extracted = extractedRaw
        .replace(/\r/g, "\n")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

      if (!extracted) {
        alert("Could not read text from the image. Try a clearer photo (straight, bright, not blurry).");
        setLoading(false);
        setOcrStatus("");
        return;
      }

      setProblem(extracted);

      // Now solve extracted text
      await handleSolveText(extracted);
    } catch (err: any) {
      console.error(err);
      alert(err?.message ?? "Failed to extract/solve from image.");
      setLoading(false);
      setOcrStatus("");
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 max-w-4xl mx-auto">
      <header className="px-2">
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight">
          Math Mastery Lab
        </h2>
        <p className="text-slate-500 text-sm mt-1">
          Paste a problem or upload a photo. OCR extracts the text and solves it.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        {/* LEFT: Solver */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm">
            <h3 className="text-base font-black mb-4 uppercase tracking-widest text-slate-400">
              Solver
            </h3>

            <textarea
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              placeholder="Paste your problem here..."
              className="w-full h-40 sm:h-48 p-4 rounded-2xl bg-slate-50 border border-slate-100 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all outline-none resize-none font-semibold text-slate-700 placeholder:text-slate-300"
            />

            {/* Buttons */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleSolve}
                disabled={loading || !problem.trim()}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 text-white font-black py-4 rounded-2xl flex items-center justify-center transition-all active:scale-[0.98] shadow-lg shadow-blue-100 uppercase tracking-widest text-sm"
              >
                {loading ? "Working..." : "Solve Step-by-Step"}
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="bg-slate-900 hover:bg-slate-800 text-white font-black py-4 rounded-2xl flex items-center justify-center transition-all active:scale-[0.98] uppercase tracking-widest text-sm"
              >
                Reset / Clear
              </button>

              <button
                type="button"
                onClick={pasteFromClipboard}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 font-black py-4 rounded-2xl flex items-center justify-center transition-all active:scale-[0.98] uppercase tracking-widest text-sm"
              >
                Paste From Clipboard
              </button>

              <label className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 font-black py-4 rounded-2xl flex items-center justify-center transition-all active:scale-[0.98] uppercase tracking-widest text-sm cursor-pointer">
                Add Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    if (!f) return;
                    setImageFileName(f.name);
                    handleImageSolve(f);
                  }}
                />
              </label>
            </div>

            {/* Status */}
            {(imageFileName || ocrStatus) && (
              <div className="mt-3 text-xs text-slate-600 space-y-1">
                {imageFileName && (
                  <div>
                    Selected image: <span className="font-bold">{imageFileName}</span>
                  </div>
                )}
                {ocrStatus && <div>OCR status: <span className="font-bold">{ocrStatus}</span></div>}
              </div>
            )}

            <div className="mt-4 text-xs text-slate-500 leading-relaxed">
              Notes:
              <ul className="list-disc pl-5 mt-1 space-y-1">
                <li>Best OCR results: straight photo, bright light, no glare, printed text.</li>
                <li>If OCR text looks messy, edit it in the box and click Solve again.</li>
              </ul>
            </div>
          </div>

          {/* Solution */}
          {solution && (
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xl">
              <div className="flex items-center justify-between gap-3 mb-6">
                <h3 className="text-lg font-black">Logical Path</h3>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(problem)}
                  className="text-xs font-black underline text-blue-700"
                >
                  Copy problem
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                    Formula
                  </div>
                  <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl font-mono text-emerald-400 font-bold text-sm shadow-inner">
                    {solution.formulaUsed}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                    Procedure
                  </div>
                  <div className="space-y-3">
                    {solution.steps.map((step, i) => (
                      <div key={i} className="flex gap-3">
                        <div className="w-7 h-7 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center text-xs font-black">
                          {i + 1}
                        </div>
                        <p className="text-sm text-slate-700 leading-relaxed">{step}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-start justify-between gap-4 flex-wrap">
                  <div>
                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                      Final Value
                    </div>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 bg-emerald-50 px-6 py-4 rounded-2xl border-2 border-emerald-100 inline-block">
                      {solution.finalAnswer}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(solution.finalAnswer)}
                      className="text-sm font-black underline text-blue-700 text-left"
                    >
                      Copy final answer
                    </button>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(solution.steps.join("\n"))}
                      className="text-sm font-black underline text-blue-700 text-left"
                    >
                      Copy steps
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Reference Sheet */}
        <div className="space-y-6">
          <div className="bg-slate-900 text-white p-6 rounded-3xl shadow-xl">
            <h3 className="text-sm font-black mb-6 uppercase tracking-widest">
              Reference Sheet
            </h3>

            <div className="space-y-6">
              {WASTEWATER_FORMULAS.map((f, i) => (
                <div key={i} className="border-b border-slate-800 pb-4 last:border-0 last:pb-0">
                  <p className="text-blue-400 text-[10px] font-black uppercase tracking-widest mb-2">
                    {f.name}
                  </p>
                  <p className="text-xs font-mono text-slate-400 leading-relaxed bg-slate-800/50 p-3 rounded-xl">
                    {f.formula}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-slate-200">
            <div className="text-sm font-black mb-2">Quick Examples</div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() =>
                  setProblem("A plant treats 3.2 MGD at 220 mg/L BOD. Find loading in lb/day.")
                }
                className="w-full text-left text-xs font-bold text-slate-700 underline"
              >
                Example 1: Loading (lb/day)
              </button>

              <button
                type="button"
                onClick={() =>
                  setProblem(
                    "A rectangular tank is 60 ft long, 20 ft wide, 10 ft deep. Flow is 1.5 MGD. Find detention time in hours."
                  )
                }
                className="w-full text-left text-xs font-bold text-slate-700 underline"
              >
                Example 2: Detention time
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


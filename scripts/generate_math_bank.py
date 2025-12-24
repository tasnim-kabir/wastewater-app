import json
import os
import re
import time
import urllib.request
import urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ENV_LOCAL = ROOT / ".env.local"
OUT_DIR = ROOT / "data"
OUT_FILE = OUT_DIR / "math-problems.json"
TMP_FILE = OUT_DIR / "math-problems.partial.json"

PLAN = [
    ("Unit Conversions", 50),
    ("Detention Time", 50),
    ("Flow & Volume", 50),
    ("Loading (lb/day)", 50),
    ("Chemical Dosing", 50),
    ("Pumps & Horsepower", 50),
]

SLEEP_SECONDS = 1.6  # conservative pacing
MAX_RETRIES = 5

def read_key_from_env_local() -> str:
    if not ENV_LOCAL.exists():
        raise RuntimeError(f"Missing {ENV_LOCAL}")
    txt = ENV_LOCAL.read_text(encoding="utf-8", errors="ignore")
    m = re.search(r"^\s*GEMINI_API_KEY\s*=\s*(.+?)\s*$", txt, flags=re.M)
    if not m:
        raise RuntimeError("GEMINI_API_KEY not found in .env.local")
    return m.group(1).strip()

def clean_json_text(t: str) -> str:
    t = (t or "").strip()
    t = re.sub(r"```json\s*", "", t, flags=re.I)
    t = t.replace("```", "").strip()
    return t

def extract_first_json_object(t: str) -> str:
    t = clean_json_text(t)
    if t.startswith("{") and t.endswith("}"):
        return t
    m = re.search(r"\{[\s\S]*\}", t)
    if not m:
        return ""
    return m.group(0).strip()

def gemini_generate(api_key: str, prompt: str) -> dict:
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        "gemini-2.5-flash:generateContent?key=" + urllib.parse.quote(api_key)
    )
    payload = {
        "contents": [{"parts": [{"text": prompt}]}]
    }
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
        return json.loads(raw)

def build_prompt(topic: str, difficulty: str, pid: str) -> str:
    return "\n".join([
        "Generate ONE wastewater operator exam math problem.",
        "Return ONLY raw JSON. No markdown. No code fences. No extra text.",
        "Schema:",
        "{",
        f'  "id": "{pid}",',
        f'  "topic": "{topic}",',
        f'  "difficulty": "{difficulty}",',
        '  "prompt": "string",',
        '  "expectedFormula": "string",',
        '  "answer": { "finalValue": number, "unit": "string" },',
        '  "solutionSteps": ["string", "..."],',
        '  "tags": ["string", "..."]',
        "}",
        "",
        "Rules:",
        "- Must include units in the prompt.",
        "- Must be exam-style and realistic for wastewater operators.",
        "- finalValue must be numeric (not a string).",
        "- Provide 3–6 clear solution steps.",
        "- Math must be internally consistent.",
    ])

def validate_problem(p: dict) -> None:
    required = ["id", "topic", "difficulty", "prompt", "expectedFormula", "answer", "solutionSteps", "tags"]
    for k in required:
        if k not in p:
            raise ValueError(f"Missing key: {k}")
    if p["difficulty"] not in ["Easy", "Medium", "Hard"]:
        raise ValueError("Invalid difficulty")
    if not isinstance(p["prompt"], str) or len(p["prompt"]) < 20:
        raise ValueError("Prompt too short")
    if not isinstance(p["expectedFormula"], str) or len(p["expectedFormula"]) < 3:
        raise ValueError("Formula too short")
    if not isinstance(p["answer"], dict):
        raise ValueError("Answer must be object")
    if not isinstance(p["answer"].get("finalValue"), (int, float)):
        raise ValueError("answer.finalValue must be number")
    if not isinstance(p["answer"].get("unit"), str) or not p["answer"]["unit"]:
        raise ValueError("answer.unit required")
    if not isinstance(p["solutionSteps"], list) or len(p["solutionSteps"]) < 2:
        raise ValueError("solutionSteps must be array >=2")
    if not isinstance(p["tags"], list):
        raise ValueError("tags must be array")

def load_existing() -> list:
    if OUT_FILE.exists():
        return json.loads(OUT_FILE.read_text(encoding="utf-8"))
    if TMP_FILE.exists():
        return json.loads(TMP_FILE.read_text(encoding="utf-8"))
    return []

def save_partial(items: list) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_FILE.write_text(json.dumps(items, indent=2), encoding="utf-8")

def save_final(items: list) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(json.dumps(items, indent=2), encoding="utf-8")
    if TMP_FILE.exists():
        TMP_FILE.unlink()

def main():
    api_key = read_key_from_env_local()
    items = load_existing()
    existing_ids = {x.get("id") for x in items if isinstance(x, dict)}
    total_target = sum(c for _, c in PLAN)

    print(f"Loaded {len(items)} existing problems. Target={total_target}")

    index = 1
    # resume index from existing ids if present
    while f"math-{index:04d}" in existing_ids:
        index += 1

    for topic, count in PLAN:
        # count how many for this topic already
        have_topic = sum(1 for x in items if x.get("topic") == topic)
        to_make = max(0, count - have_topic)

        for i in range(to_make):
            pid = f"math-{index:04d}"
            difficulty = "Easy" if (i % 3 == 0) else "Medium" if (i % 3 == 1) else "Hard"
            prompt = build_prompt(topic, difficulty, pid)

            attempt = 0
            while True:
                attempt += 1
                try:
                    resp = gemini_generate(api_key, prompt)
                    model_text = resp.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
                    json_text = extract_first_json_object(model_text)
                    if not json_text:
                        raise ValueError("No JSON found in model output")

                    p = json.loads(json_text)
                    # enforce fields
                    p["id"] = pid
                    p["topic"] = topic
                    p["difficulty"] = difficulty
                    if "tags" not in p or not isinstance(p["tags"], list):
                        p["tags"] = []

                    validate_problem(p)
                    items.append(p)
                    existing_ids.add(pid)

                    print(f"OK {pid} ({topic}) [{difficulty}]")
                    if len(items) % 10 == 0:
                        save_partial(items)

                    index += 1
                    break
                except (urllib.error.HTTPError, urllib.error.URLError) as e:
                    msg = getattr(e, "read", lambda: b"")()
                    print(f"WARN {pid} attempt {attempt}: HTTP error {e} {msg[:200]}")
                except Exception as e:
                    print(f"WARN {pid} attempt {attempt}: {e}")

                if attempt >= MAX_RETRIES:
                    save_partial(items)
                    raise RuntimeError(f"Failed too many times on {pid}")

                time.sleep(2.0 + attempt)

            time.sleep(SLEEP_SECONDS)

    save_final(items)
    print(f"Saved {len(items)} problems to {OUT_FILE}")

if __name__ == "__main__":
    main()

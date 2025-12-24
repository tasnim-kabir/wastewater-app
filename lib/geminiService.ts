import type { MathSolution } from './types';

export async function generateMathSolution(problem: string): Promise<MathSolution> {
  const resp = await fetch('/api/solve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ problem }),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(text);
  }

  return resp.json();
}

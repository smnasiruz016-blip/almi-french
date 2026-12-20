/**
 * RR-483 · the AI rubric: the OFFICIAL criteria the grader is told to use (FRENCH_official_specs_2026-12.md: FEI-EVAL for TCF,
 * the DELF/DALF /25 grids), and a deterministic CALIBRATION applied after the AI answers, so the estimate is never more generous
 * than the evidence:
 *   1. word rule — a writing task under the official minimum (or, for TCF, over the maximum) is capped at "A1 non atteint";
 *   2. band cap — the 0–1 fraction can never sit above the top of the CEFR band the grader itself named;
 *   3. thin evidence — a very short answer cannot score above A2;
 * and the band is always shown as an ESTIMATE. Pure: no AI call, no network.
 */
import type { OfficialWritingRule } from "./official";

export const OFFICIAL_CRITERIA: Record<"TCF" | "TEF" | "DELF-DALF", string> = {
  TCF: "Use the TCF criteria (France Éducation international): LINGUISTIC (lexis, grammar; for speech also fluency), PRAGMATIC (task completion, interaction, structure, coherence and cohesion, thematic development) and SOCIOLINGUISTIC (appropriateness to the situation and the reader or listener). The TCF marks expression /20, double-marked blind.",
  TEF: "Use the TEF criteria (CCI Paris Île-de-France): task completion, coherence and organisation, lexical range and control, grammatical range and control, and register appropriate to the situation. TEF scores each épreuve 0–699.",
  "DELF-DALF": "Use the official DELF/DALF grid for this level: each épreuve is marked /25 (task completion, coherence, sociolinguistic appropriateness, lexis and morphosyntax). Pass = 50/100 with at least 5/25 in every épreuve.",
};

export const STRICTNESS =
  "Be strict. When in doubt between two bands, choose the LOWER one. Name exactly one CEFR band in level_estimate (A1, A2, B1, B2, C1 or C2, or \"A1 non atteint\"). Never round up for effort or length.";

/** top of each band on the 0–1 fraction the engines turn into a scale score */
export const BAND_CAP: Record<string, number> = { "A1 non atteint": 0.05, A1: 0.25, A2: 0.4, B1: 0.55, B2: 0.7, C1: 0.85, C2: 1 };
const BANDS = ["C2", "C1", "B2", "B1", "A2", "A1"];

export function bandOf(levelEstimate: string): string | null {
  if (/A1\s*non\s*atteint/i.test(levelEstimate)) return "A1 non atteint";
  // the LOWEST band the text names wins (strict: "B1/B2" → B1)
  const named = BANDS.filter((b) => new RegExp(`\\b${b}\\b`, "i").test(levelEstimate));
  return named.length ? named[named.length - 1] : null;
}

export type Calibrated = { fraction: number; levelEstimate: string; capped: string[] };

export function calibrate(g: { fraction: number; level_estimate: string }, ctx: { words: number; rule: OfficialWritingRule | null; speaking: boolean }): Calibrated {
  const capped: string[] = [];
  let f = Math.max(0, Math.min(1, Number.isFinite(g.fraction) ? g.fraction : 0));
  let band = bandOf(g.level_estimate);
  const tcf = ctx.rule?.exam.startsWith("TCF");
  if (!ctx.speaking && ctx.rule && (ctx.words < ctx.rule.min || (tcf && ctx.rule.max !== null && ctx.words > ctx.rule.max))) {
    band = "A1 non atteint";
    capped.push(ctx.words < ctx.rule.min ? `below the official minimum of ${ctx.rule.min} words` : `above the official maximum of ${ctx.rule.max} words`);
  }
  if (ctx.words < 25 && band !== "A1 non atteint" && (!band || BAND_CAP[band] > BAND_CAP.A2)) {
    band = "A2";
    capped.push("very short answer: too little evidence for a higher band");
  }
  if (band && f > BAND_CAP[band]) { f = BAND_CAP[band]; capped.push(`score held to the top of ${band}`); }
  if (!band) { band = "unclear"; f = Math.min(f, BAND_CAP.A2); capped.push("no clear band named: held at A2"); }
  return { fraction: f, levelEstimate: `${band === "unclear" ? "Band unclear" : band === "A1 non atteint" ? "A1 non atteint" : `Around ${band}`} (AlmiFrench estimate)`, capped };
}

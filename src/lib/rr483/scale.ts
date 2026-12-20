/**
 * RR-483 · a mock section's raw result shown on the exam's OFFICIAL scale, always labelled an estimate:
 *   TCF Canada CO / CE → 100–699 (FEI-RES: wrong or blank = 0, difficulty-weighted, so ours is a linear ESTIMATE);
 *   TEF Canada CO / CE → 0–699 (CCI-TEFCA-R).
 * The estimated NCLC is read from the official IRCC tables in ./official (CO and CE coded separately). Pure.
 */
import { IRCC_TCF, IRCC_TEF_POST_2023, NCLC_ESTIMATE_LABEL, type NclcRow } from "./official";

export type ScaleEstimate = { scaleMin: number; scaleMax: number; score: number; nclc: number | null; label: string };

export const TCF_OBJECTIVE_SCALE = { min: 100, max: 699 } as const;
export const TEF_SCALE = { min: 0, max: 699 } as const;

export function nclcFrom(table: NclcRow[], skill: "co" | "ce" | "ee" | "eo", score: number): number | null {
  for (const r of table) if (score >= r[skill][0] && score <= r[skill][1]) return r.nclc;
  return score > table[0][skill][1] ? 10 : null; // below NCLC 4: no band
}

export function mockScale(exam: "tcf-canada" | "tef-canada", module: "co" | "ce", correct: number, total: number): ScaleEstimate {
  const f = total > 0 ? Math.max(0, Math.min(1, correct / total)) : 0;
  const s = exam === "tcf-canada" ? TCF_OBJECTIVE_SCALE : TEF_SCALE;
  const score = Math.round(s.min + f * (s.max - s.min));
  const nclc = nclcFrom(exam === "tcf-canada" ? IRCC_TCF : IRCC_TEF_POST_2023, module, score);
  return { scaleMin: s.min, scaleMax: s.max, score, nclc, label: NCLC_ESTIMATE_LABEL };
}

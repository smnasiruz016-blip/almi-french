// RR-483b · which word and timing targets of the practice bank are OFFICIAL, and which are AlmiFrench practice targets.
// Owner GREEN (20 Dec 2026): a live row whose word range or speaking timing is not exactly one of the official tasks of its exam
// family (and level, for DELF/DALF) keeps its target, but the row says so: payload.targetKind = "practice" (writing) and
// payload.timingKind = "practice" (speaking), and a prompt that printed the range as "(N–M mots)" names it a practice target.
// The UI labels these rows "AlmiFrench practice target … (not an official limit / timing)". Pure functions: no DB, no React.
import { formatByKey, type ExamFormat, type SpeakingTask } from "../rr483/official";

export const PRACTICE = "practice" as const;
export const PRACTICE_TIMING_NOTE = "not an official timing";

const FAMILY_FORMATS: Record<string, string[]> = { TCF: ["tcf-canada", "tcf-irn", "tcf-tp"], TEF: ["tef-canada", "tef-irn"] };
const DELF_BY_LEVEL: Record<string, string> = { A1: "delf-a1", A2: "delf-a2", B1: "delf-b1", B2: "delf-b2", C1: "dalf-c1", C2: "dalf-c2" };

/** The official formats a bank row of this family and level can be served under. */
export function formatsFor(examFamily: string | null, level: string): ExamFormat[] {
  const keys = examFamily === "DELF_DALF" ? (DELF_BY_LEVEL[level] ? [DELF_BY_LEVEL[level]] : []) : FAMILY_FORMATS[examFamily ?? ""] ?? [];
  return keys.map((k) => formatByKey(k)).filter((f): f is ExamFormat => !!f);
}

/** true when (min, max) is exactly an official writing task of one of the row's formats (a min-only task needs max null). */
export function writingTargetIsOfficial(examFamily: string | null, level: string, min: number | null | undefined, max: number | null | undefined): boolean {
  if (typeof min !== "number") return true; // no target, nothing to label
  return formatsFor(examFamily, level).some((f) => f.writing.tasks.some((t) => t.min === min && t.max === (max ?? null)));
}

/** the official speaking time of a task (the prep is inside the task time unless it comes before the oral) */
export const officialSpeakSeconds = (t: SpeakingTask) => (t.prepSeconds && !t.prepBefore ? t.totalSeconds - t.prepSeconds : t.totalSeconds);

/** true when (prep, speak) is exactly an official speaking task of one of the row's formats. An unconfirmed official prep (null)
 *  never makes a stated prep official. */
export function speakingTimingIsOfficial(examFamily: string | null, level: string, prep: number | null | undefined, speak: number | null | undefined): boolean {
  if (typeof prep !== "number" && typeof speak !== "number") return true; // no timing, nothing to label
  return formatsFor(examFamily, level).some((f) =>
    f.speaking.tasks.some((t) => (t.prepSeconds === null ? prep == null : t.prepSeconds === (prep ?? 0)) && officialSpeakSeconds(t) === speak),
  );
}

/** The owner's GREEN of 20 Dec 2026 covers exactly the groups the RR-483 report listed (its "UPDATES NEEDING GREEN"). Rows of the
 *  same kind outside these groups are NOT labelled in the DB yet: they wait for the owner's word. */
export function inRound1Green(r: { examFamily: string | null; level: string; skill: string; payload: Record<string, unknown> }): boolean {
  const p = r.payload ?? {};
  if (r.skill === "EXPRESSION_ECRITE") {
    const k = `${p.wordMin}-${p.wordMax}`;
    if (r.examFamily === "TEF" && (k === "80-120" || k === "200-260" || k === "450-550")) return true;
    if (r.examFamily === "TCF" && (k === "450-550" || k === "40-60" || k === "200-250")) return true;
    if (r.examFamily === "DELF_DALF" && r.level === "A1" && (k === "15-30" || k === "20-35" || k === "25-40")) return true;
    if (r.examFamily === "DELF_DALF" && r.level === "A2" && k === "40-60") return true;
    if (r.examFamily === "DELF_DALF" && r.level === "C1" && k === "200-240") return true;
    return false;
  }
  if (r.skill === "EXPRESSION_ORALE") {
    if (r.examFamily === "TEF" && p.prepSeconds === 60) return true;
    if (r.examFamily === "DELF_DALF" && r.level === "B2" && p.prepSeconds === 600 && p.speakSeconds === 180) return true;
  }
  return false;
}

type Row = { examFamily: string | null; level: string; skill: string; prompt: string; payload: Record<string, unknown> };

/** The prompt's printed range "(N–M mots)" becomes a labelled practice target; any other prompt is unchanged. */
export function labelPromptRange(prompt: string): string {
  return prompt.replace(/\((\d+)\s*[–-]\s*(\d+) mots\)/g, (_m, a, b) => `(AlmiFrench practice target: ${a}–${b} words, not an official limit)`);
}

/** What a row must look like under the owner's GREEN: same targets, labelled when they are not official. null = no change. */
export function practiceLabelled(r: Row): { prompt: string; payload: Record<string, unknown> } | null {
  const p = r.payload ?? {};
  let payload = p;
  if (r.skill === "EXPRESSION_ECRITE" && !writingTargetIsOfficial(r.examFamily, r.level, p.wordMin as number, p.wordMax as number | null)) {
    if (p.targetKind !== PRACTICE) payload = { ...payload, targetKind: PRACTICE };
  }
  if (r.skill === "EXPRESSION_ORALE" && !speakingTimingIsOfficial(r.examFamily, r.level, p.prepSeconds as number, p.speakSeconds as number)) {
    if (p.timingKind !== PRACTICE) payload = { ...payload, timingKind: PRACTICE };
  }
  const labelled = payload.targetKind === PRACTICE || payload.timingKind === PRACTICE;
  const prompt = labelled ? labelPromptRange(r.prompt) : r.prompt;
  return payload === p && prompt === r.prompt ? null : { prompt, payload };
}

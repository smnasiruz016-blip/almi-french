/**
 * RR-423 · AlmiFrench content v1 (beta-g, 29 Nov 2026): 5 tests each for TCF Canada, TEF Canada, DELF A1–B2 and DALF C1
 * (Compréhension orale + Compréhension écrite: 1,795 objective items), plus one Expression pack per exam (DALF C2 has a pack only).
 * src/content/rr423/almifrench_content_v1.json is the factory's file, copied byte for byte (md5 pinned in scripts/rr423/inputs.ts).
 * This module only READS it and reshapes it; it never changes a word of the content. Pure: no database, no network.
 */
import raw from "@/content/rr423/almifrench_content_v1.json";
import { TEST_FORMAT, TEST_TOPIC, isFrTest } from "./format";
export { TEST_FORMAT, TEST_TOPIC, isFrTest };

export type ModuleKey = "co" | "ce";
export type RawItem = { kind: "Q" | "S" | "W" | "J"; stem: string; answer: string; why: string; text: number; options?: string[] };
export type RawText = { id?: string; title: string; body: string };
export type RawTeil = {
  head: string;
  texts: RawText[];
  items: RawItem[];
  ads: { id: string; text: string }[];
  opinions: { n: number; who: string; text: string }[];
  anweisung?: string;
  personen?: string;
  frage?: string;
  thema?: string;
};
export type RawModule = { module: ModuleKey; teile: RawTeil[] };
export type RawTest = { n: number; modules: Record<ModuleKey, RawModule> };
export type RawExam = { exam: string; level: string; name: string; tests: RawTest[]; pack_markdown: string };
export type RawContent = { product: string; version: string; date: string; scoring_note: string; source_files: Record<string, string>; exams: RawExam[] };

export const CONTENT = raw as unknown as RawContent;

/** the seven tested exams (DALF C2 has no scored items: a pack only) */
export type ExamKey = "tcf-canada" | "tef-canada" | "delf-a1" | "delf-a2" | "delf-b1" | "delf-b2" | "dalf-c1";
export type ExamDef = {
  key: ExamKey;
  name: string; // the content file's exam name
  examId: string; // src/lib/french/exams.ts id (the scale + engine of the attempt)
  family: "TCF" | "TEF" | "DELF_DALF";
  level: "A1" | "A2" | "B1" | "B2" | "C1"; // the FrenchItem row's level (TCF/TEF cover A1–C2: see LEVEL_NOTE)
  accent: "fr-CA" | "fr-FR";
  /** official items per part (from the official demo documents / the Source of Truth) */
  shape: Record<ModuleKey, number[]>;
  /** official module time in minutes */
  minutes: Record<ModuleKey, number>;
  /** how often the official exam plays each recording, per CO part */
  plays: number[];
};
/** TCF/TEF Canada test every level from A1 to C2 in one paper, but FrenchItem.level is required (no enum change in RR-423):
 *  their rows carry B2, the level IRCC's NCLC 7 sits at; the page shows "A1–C2", never B2. */
export const LEVEL_NOTE = "TCF Canada and TEF Canada rows carry level B2 in the database only because the column is required; the test covers A1–C2.";

export const EXAMS: ExamDef[] = [
  { key: "tcf-canada", name: "TCF Canada", examId: "tcf-canada", family: "TCF", level: "B2", accent: "fr-CA", shape: { co: [39], ce: [39] }, minutes: { co: 35, ce: 60 }, plays: [1] },
  { key: "tef-canada", name: "TEF Canada", examId: "tef-canada", family: "TEF", level: "B2", accent: "fr-CA", shape: { co: [40], ce: [40] }, minutes: { co: 40, ce: 60 }, plays: [1] },
  { key: "delf-a1", name: "DELF A1", examId: "delf-a1", family: "DELF_DALF", level: "A1", accent: "fr-FR", shape: { co: [4, 4, 4, 5], ce: [5, 5, 5, 5] }, minutes: { co: 20, ce: 30 }, plays: [2, 2, 2, 2] },
  { key: "delf-a2", name: "DELF A2", examId: "delf-a2", family: "DELF_DALF", level: "A2", accent: "fr-FR", shape: { co: [6, 6, 6, 4], ce: [6, 6, 6, 5] }, minutes: { co: 25, ce: 30 }, plays: [2, 2, 2, 2] },
  { key: "delf-b1", name: "DELF B1", examId: "delf-b1", family: "DELF_DALF", level: "B1", accent: "fr-FR", shape: { co: [6, 7, 7], ce: [16, 7, 7] }, minutes: { co: 25, ce: 45 }, plays: [2, 2, 2] },
  { key: "delf-b2", name: "DELF B2", examId: "delf-b2", family: "DELF_DALF", level: "B2", accent: "fr-FR", shape: { co: [7, 7, 6], ce: [7, 7, 6] }, minutes: { co: 30, ce: 60 }, plays: [2, 2, 1] },
  { key: "dalf-c1", name: "DALF C1", examId: "dalf-c1", family: "DELF_DALF", level: "C1", accent: "fr-FR", shape: { co: [10, 7], ce: [12] }, minutes: { co: 40, ce: 50 }, plays: [2, 1] },
];
export const examDef = (key: string) => EXAMS.find((e) => e.key === key);
export const rawExam = (name: string) => CONTENT.exams.find((e) => e.name === name);

// ───────────────────────── the test payload (what a FrenchItem row holds) ─────────────────────────

export type TestKind = "MC" | "MATCH";
export type TestItem = { id: string; kind: TestKind; stem: string; options?: { id: string; text: string }[]; text: number; answer: string; why: string; /** RR-483: the item's CEFR level (mocks only) */ cefr?: string };
/** RR-483: `lines` = the explicit cast of a mock recording (one Edge voice per line, as the pack tags it); the clip is made from it. */
export type TestText = { id?: string; title: string; body: string; lines?: { voice: string; text: string }[] };
export type TestTeil = {
  n: number;
  head: string;
  anweisung?: string;
  thema?: string;
  frage?: string;
  personen?: string;
  texts: TestText[];
  ads: { id: string; text: string }[];
  opinions: { n: number; who: string; text: string }[];
  letters: string[];
  plays: number;
  items: TestItem[];
};
/** RR-483: `mock` = the 2026 full-mock id ("TCFC-M01"); absent on the RR-423 tests. */
export type TestPayload = { format: typeof TEST_FORMAT; exam: ExamKey; module: ModuleKey; test: number; teile: TestTeil[]; mock?: string };

const LETTERS = "abcdefghij".split("");

/** The letter list of a matching part, read from the part itself (never guessed): its ads (a–f); else the lettered people it
 *  lists ("a) Léon … · b) Inès …"), in its people line or its opinions ("a) Jeanne, restauratrice"). */
export function lettersOf(t: RawTeil): string[] {
  if (!t.items.some((i) => i.kind === "S" || i.kind === "W")) return [];
  if (t.ads.length) return t.ads.map((a) => a.id);
  const fromOpinions = t.opinions.map((o) => /^([a-j])\)/.exec(o.who)?.[1]).filter((x): x is string => !!x);
  if (fromOpinions.length) return fromOpinions;
  const fromPeople = [...(t.personen ?? "").matchAll(/(?:^|·\s*)([a-j])\)/g)].map((m) => m[1]);
  if (fromPeople.length) return [...new Set(fromPeople)];
  return [];
}

export function buildTest(exam: ExamDef, module: ModuleKey, test: RawTest): TestPayload {
  const teile: TestTeil[] = test.modules[module].teile.map((t, ti) => {
    const n = ti + 1;
    const teil: TestTeil = {
      n,
      head: t.head,
      texts: t.texts.map((x) => (x.id !== undefined ? { id: x.id, title: x.title, body: x.body } : { title: x.title, body: x.body })),
      ads: t.ads,
      opinions: t.opinions,
      letters: lettersOf(t),
      plays: module === "co" ? exam.plays[ti] ?? 1 : 0,
      items: t.items.map((i, ii) => {
        const it: TestItem = { id: `t${n}-${ii + 1}`, kind: i.kind === "S" || i.kind === "W" ? "MATCH" : "MC", stem: i.stem, text: i.text, answer: i.answer, why: i.why };
        if (i.options && i.options.length) it.options = i.options.map((text, k) => ({ id: LETTERS[k], text }));
        return it;
      }),
    };
    for (const k of ["anweisung", "thema", "frage", "personen"] as const) if (t[k] !== undefined) teil[k] = t[k];
    return teil;
  });
  return { format: TEST_FORMAT, exam: exam.key, module, test: test.n, teile };
}

export const MODULE_SKILL: Record<ModuleKey, "COMPREHENSION_ORALE" | "COMPREHENSION_ECRITE"> = { co: "COMPREHENSION_ORALE", ce: "COMPREHENSION_ECRITE" };
export const MODULE_NAME: Record<ModuleKey, string> = { co: "Compréhension de l'oral", ce: "Compréhension écrite" };
export const testId = (exam: ExamKey, module: ModuleKey, n: number) => `rr423-${exam}-t${n}-${module}`;
export const testTitle = (exam: ExamDef, module: ModuleKey, n: number) => `${exam.name} · Test ${n} · ${MODULE_NAME[module]}`;

export type TestRef = { exam: ExamDef; module: ModuleKey; test: RawTest };
export function allTests(): TestRef[] {
  const out: TestRef[] = [];
  for (const exam of EXAMS) {
    const r = rawExam(exam.name);
    if (!r) throw new Error(`the content has no exam "${exam.name}"`);
    for (const test of r.tests) for (const module of ["co", "ce"] as ModuleKey[]) out.push({ exam, module, test });
  }
  return out;
}

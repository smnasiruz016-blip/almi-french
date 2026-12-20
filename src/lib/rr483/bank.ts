/**
 * RR-483 · the 2026 full mocks (FRENCH_mocks_pack.json, version 2026-12-18: TCF Canada ×3, TEF Canada ×2), turned into FrenchItem
 * rows, word for word. Pure: no database, no network. The pack is the factory's file copied byte for byte (md5 pinned below).
 *
 *   per mock: 1 CO whole-test row + 1 CE whole-test row (the RR-423 whole-test payload, so the existing runner, submit route and
 *   audio route serve them), one WRITING_TASK row per EE task and one SPEAKING_TASK row per EO task.
 *   ids: rr483-<mock>-co | -ce | -ee-<task> | -eo-<task>  (lower case), never an existing id.
 *
 * NOT PART OF THE SEED BANK. The build's seed (scripts/seed/append.ts) never inserts these rows; only the owner's write
 * (scripts/rr483/apply-rr483.ts, after "merged") does. append.ts reads RR483_KEYS so that its reconcile phase keeps them.
 */
import raw from "@/content/rr483/FRENCH_mocks_pack.json";
import { TEST_FORMAT, TEST_TOPIC } from "../rr423/format";
import type { TestPayload, TestItem, TestText } from "../rr423/content";
import { formatByKey } from "./official";
import { packWords } from "../rr423/pack-answer";

/** the shape src/components/french/ModelAnswers.tsx renders */
const model = (level: string, text: string, note: string) => ({ level: `Model ${level}`, cefr: level, text, note, wordCount: packWords(text), withMistakes: false });

export const PACK_FILE = "src/content/rr483/FRENCH_mocks_pack.json";
export const PACK_MD5 = "a3697669b8baf0c17f917d77a12e2d8a";
export const MOCK_TOPIC = "rr483-mock";

type Spk = { locale: "fr-CA" | "fr-FR"; gender: "f" | "m"; edge_voice: string; edge_voice_alt?: string };
type CoDoc = { doc_id: string; level: string; context: string; speakers: Record<string, Spk>; script: { speaker: string; text: string }[]; plays: number; item_ids: string[] };
type CeDoc = { doc_id: string; level: string; context: string; text: string; item_ids: string[] };
type Mcq = { item_id: string; number: number; doc_id: string; cefr: string; question: string; options: Record<string, string>; key: string; reason_fr: string };
type Model = { level: string; text: string; notes_fr?: string; word_count?: number; word_count_if_elisions_split?: number };
type EeTask = { task_id: string; task: string; minutes?: number; word_range: [number, number | null]; prompt_fr: string; documents?: { title: string; text: string }[]; article_start?: string; models: Model[] };
type EoTask = { task_id: string; task: string; timing: string; prep: string; prompt_fr: string; document?: string; examiner_prompts?: string[]; model: { level: string; transcript: [string, string][] }; notes_fr?: string };
export type RawMock = {
  mock_id: string;
  exam: "TCF Canada" | "TEF Canada";
  spec: { CO: { items: number; minutes: number; plays?: number }; CE: { items: number; minutes: number }; EE: { tasks: number; minutes: number }; EO: { tasks: number; minutes: number } };
  sections: { CO: { documents: CoDoc[]; items: Mcq[] }; CE: { documents: CeDoc[]; items: Mcq[] }; EE: { tasks: EeTask[] }; EO: { tasks: EoTask[] } };
};
export type RawPack = { pack: string; version: string; design_notes: Record<string, string>; mocks: RawMock[] };
export const PACK = raw as unknown as RawPack;

export type MockKey = "tcf-canada" | "tef-canada";
export const examKeyOf = (m: RawMock): MockKey => (m.exam === "TCF Canada" ? "tcf-canada" : "tef-canada");
export const familyOf = (m: RawMock): "TCF" | "TEF" => (m.exam === "TCF Canada" ? "TCF" : "TEF");
export const mockNo = (m: RawMock) => Number(m.mock_id.slice(-2));
export const mockSlug = (m: RawMock) => m.mock_id.toLowerCase();
export const mockName = (m: RawMock) => `${m.exam} · Mock ${mockNo(m)} (2026)`;
export const findMock = (slug: string) => PACK.mocks.find((m) => mockSlug(m) === slug.toLowerCase());

/** the official task label the item practises: TCF "Tâche n", TEF "Section A/B" */
export const taskLabel = (task: string) => (/^T(\d)$/.test(task) ? `Tâche ${task.slice(1)}` : task);

/** a speaker label for the transcript (practice mode): the pack's key, upper case */
const label = (k: string) => k.toUpperCase();

function coPayload(m: RawMock): TestPayload {
  const docs = m.sections.CO.documents;
  const idx = new Map(docs.map((d, i) => [d.doc_id, i]));
  const texts: TestText[] = docs.map((d, i) => ({
    title: `Document ${i + 1} · ${d.context}`,
    body: d.script.map((l) => (Object.keys(d.speakers).length > 1 ? `${label(l.speaker)} : ${l.text}` : l.text)).join("\n"),
    lines: d.script.map((l) => ({ voice: d.speakers[l.speaker].edge_voice, text: l.text })),
  }));
  return { format: TEST_FORMAT, exam: examKeyOf(m), module: "co", test: mockNo(m), mock: m.mock_id, teile: [teil(m, "co", texts, m.sections.CO.items, idx)] };
}

function cePayload(m: RawMock): TestPayload {
  const docs = m.sections.CE.documents;
  const idx = new Map(docs.map((d, i) => [d.doc_id, i]));
  const texts: TestText[] = docs.map((d, i) => ({ title: `Document ${i + 1} · ${d.context}`, body: d.text }));
  return { format: TEST_FORMAT, exam: examKeyOf(m), module: "ce", test: mockNo(m), mock: m.mock_id, teile: [teil(m, "ce", texts, m.sections.CE.items, idx)] };
}

function teil(m: RawMock, module: "co" | "ce", texts: TestText[], items: Mcq[], idx: Map<string, number>) {
  const n = items.length;
  const head = module === "co" ? `Compréhension orale · ${n} questions` : `Compréhension écrite · ${n} questions`;
  return {
    n: 1,
    head,
    texts,
    ads: [],
    opinions: [],
    letters: [],
    plays: module === "co" ? 1 : 0,
    items: items.map((q): TestItem => {
      const t = idx.get(q.doc_id);
      if (t === undefined) throw new Error(`${q.item_id}: document ${q.doc_id} is not in the section`);
      return {
        id: `q${q.number}`,
        kind: "MC",
        stem: q.question,
        options: Object.entries(q.options).map(([k, v]) => ({ id: k.toLowerCase(), text: v })),
        text: t,
        answer: q.key.toLowerCase(),
        why: q.reason_fr,
        cefr: q.cefr,
      };
    }),
  };
}

export type Rr483Row = {
  id: string;
  level: "B2";
  skill: "COMPREHENSION_ORALE" | "COMPREHENSION_ECRITE" | "EXPRESSION_ECRITE" | "EXPRESSION_ORALE";
  taskType: "MCQ" | "WRITING_TASK" | "SPEAKING_TASK";
  examFamily: "TCF" | "TEF";
  title: string;
  prompt: string;
  payload: unknown;
  difficulty: "CORE";
  guidanceNote: string | null;
  timeLimitSeconds: number;
  topicTag: string;
};

const parseSeconds = (s: string): number => {
  const m = /(\d+)\s*min(?:\s*(\d+))?/.exec(s);
  return m ? Number(m[1]) * 60 + (m[2] ? Number(m[2]) : 0) : NaN;
};

/** the examiner's spoken prompts of an EO task (pre-rendered with an Edge voice): the task line, then any questions */
export function examinerLines(m: RawMock, t: EoTask): { voice: string; text: string }[] {
  const voice = "fr-CA-AntoineNeural"; // a Canadian examiner for both Canada exams (fr-CA for Canada items)
  return [t.prompt_fr, ...(t.examiner_prompts ?? [])].map((text) => ({ voice, text }));
}

export function rowsFor(m: RawMock): Rr483Row[] {
  const fam = familyOf(m);
  const fmt = formatByKey(examKeyOf(m))!;
  const s = mockSlug(m);
  const base = { level: "B2" as const, examFamily: fam, difficulty: "CORE" as const, guidanceNote: null };
  const co = coPayload(m);
  const ce = cePayload(m);
  const rows: Rr483Row[] = [
    { ...base, id: `rr483-${s}-co`, skill: "COMPREHENSION_ORALE", taskType: "MCQ", title: `${mockName(m)} · Compréhension de l'oral`, prompt: `Full mock section: ${co.teile[0].items.length} questions, ${m.spec.CO.minutes} minutes. One point per item.`, payload: co, timeLimitSeconds: m.spec.CO.minutes * 60, topicTag: TEST_TOPIC },
    { ...base, id: `rr483-${s}-ce`, skill: "COMPREHENSION_ECRITE", taskType: "MCQ", title: `${mockName(m)} · Compréhension écrite`, prompt: `Full mock section: ${ce.teile[0].items.length} questions, ${m.spec.CE.minutes} minutes. One point per item.`, payload: ce, timeLimitSeconds: m.spec.CE.minutes * 60, topicTag: TEST_TOPIC },
  ];
  for (const t of m.sections.EE.tasks) {
    const lbl = taskLabel(t.task);
    const official = fmt.writing.tasks.find((x) => x.label === lbl);
    const situation = [t.article_start, ...(t.documents ?? []).map((d) => `${d.title}\n${d.text}`)].filter(Boolean).join("\n\n");
    rows.push({
      ...base, id: `rr483-${s}-ee-${t.task.toLowerCase().replace(/\s+/g, "-")}`, skill: "EXPRESSION_ECRITE", taskType: "WRITING_TASK",
      title: `${mockName(m)} · Expression écrite · ${lbl}`, prompt: t.prompt_fr,
      payload: { mock: m.mock_id, task: lbl, situation: situation || undefined, instruction: t.prompt_fr, wordMin: t.word_range[0], wordMax: t.word_range[1], sectionMinutes: m.spec.EE.minutes, taskMinutes: t.minutes ?? official?.minutes ?? null, models: t.models.map((x) => model(x.level, x.text, x.notes_fr ?? "")) },
      timeLimitSeconds: (t.minutes ?? 0) * 60, topicTag: MOCK_TOPIC,
    });
  }
  for (const t of m.sections.EO.tasks) {
    const lbl = taskLabel(t.task);
    const official = fmt.speaking.tasks.find((x) => x.label === lbl);
    const total = parseSeconds(t.timing);
    const prep = official ? official.prepSeconds : null;
    rows.push({
      ...base, id: `rr483-${s}-eo-${t.task.toLowerCase().replace(/\s+/g, "-")}`, skill: "EXPRESSION_ORALE", taskType: "SPEAKING_TASK",
      title: `${mockName(m)} · Expression orale · ${lbl}`, prompt: t.prompt_fr,
      payload: {
        mock: m.mock_id, task: lbl, taskPrompt: [t.prompt_fr, t.document].filter(Boolean).join("\n\n"),
        // official timers: the total task time and the prep inside it (null prep = not stated by the official pages)
        totalSeconds: total, prepSeconds: prep, speakSeconds: prep === null ? total : total - prep, prepUnconfirmed: prep === null,
        examinerLines: examinerLines(m, t),
        models: [model(t.model.level, t.model.transcript.map(([who, line]) => `${who === "C" ? "Candidat·e" : "Examinateur·rice"} : ${line}`).join("\n"), t.notes_fr ?? "")],
      },
      timeLimitSeconds: total, topicTag: MOCK_TOPIC,
    });
  }
  return rows;
}

export const allRows = (): Rr483Row[] => PACK.mocks.flatMap(rowsFor);

/** append.ts's key (level|skill|title) of every RR-483 row: reconcile keeps them, the build never inserts them */
export const RR483_KEYS = new Set(allRows().map((r) => `${r.level}|${r.skill}|${r.title}`));

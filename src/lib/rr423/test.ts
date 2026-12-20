/**
 * RR-423 G3 · a whole-test attempt: what the client may see before submit, the deterministic score (1 point per item), and the
 * review after submit (the learner's answer, the right answer, the why). The keys (`answer`) and the explanations (`why`) never
 * leave the server before submit, and a CO script (`body`) never leaves it at all: the audio route serves its clip.
 */
import { z } from "zod";
import type { TestItem, TestKind, TestPayload, TestTeil } from "./content";

export const SCORE_LABEL = "AlmiFrench practice estimate, not an official score";

export type ClientItem = { id: string; kind: TestKind; stem: string; options?: { id: string; text: string }[]; text: number };
export type RunMode = "exam" | "practice";
/** RR-483: `transcript` = the CO script, sent ONLY in practice mode (replay + transcript); never in exam mode. */
export type ClientText = { id?: string; title: string; body?: string; audio?: true; transcript?: string };
export type ClientTeil = Omit<TestTeil, "texts" | "items"> & { texts: ClientText[]; items: ClientItem[] };
export type ClientTest = { format: TestPayload["format"]; exam: string; module: TestPayload["module"]; test: number; teile: ClientTeil[]; mock?: string };

/** the client copy: every key, every why and (in exam mode) every CO script removed. Practice mode adds the CO transcript. */
export function sanitizeTest(p: TestPayload, mode: RunMode = "exam"): ClientTest {
  return {
    ...(p.mock ? { mock: p.mock } : {}),
    format: p.format,
    exam: p.exam,
    module: p.module,
    test: p.test,
    teile: p.teile.map((t) => {
      const { texts, items, ...rest } = t;
      return {
        ...rest,
        texts: texts.map((x) => {
          const o: ClientText = { title: x.title };
          if (x.id !== undefined) o.id = x.id;
          if (p.module === "co") {
            o.audio = true;
            if (mode === "practice") o.transcript = x.body;
          } else o.body = x.body;
          return o;
        }),
        items: items.map((i) => {
          const ci: ClientItem = { id: i.id, kind: i.kind, stem: i.stem, text: i.text };
          if (i.options) ci.options = i.options;
          return ci;
        }),
      };
    }),
  };
}

export const testResponseSchema = z.object({ answers: z.record(z.string(), z.string().max(20)) }).strict();

const allItems = (p: TestPayload) => p.teile.flatMap((t) => t.items);

/** one point per item, compared exactly with the key (a letter); an unanswered item scores 0. Malformed input throws. */
export function scoreTest(p: TestPayload, response: unknown) {
  const r = testResponseSchema.parse(response);
  const detail = allItems(p).map((i) => ({ id: i.id, correct: (r.answers[i.id] ?? "").trim() === i.answer }));
  const correct = detail.filter((d) => d.correct).length;
  const max = detail.length;
  return { pointsEarned: correct, pointsMax: max, fraction: max ? correct / max : 0, detail };
}

function display(t: TestTeil, i: TestItem, v: string): string {
  if (!v) return "—";
  if (i.kind === "MC") return `${v.toUpperCase()}) ${i.options?.find((o) => o.id === v)?.text ?? ""}`.trim();
  const ad = t.ads.find((a) => a.id === v)?.text;
  if (ad) return `${v}) ${ad}`;
  const op = t.opinions.find((o) => new RegExp(`^${v}\\)`).test(o.who))?.who;
  if (op) return op;
  const person = new RegExp(`(?:^|·\\s*)${v}\\)\\s*([^·]+)`).exec(t.personen ?? "")?.[1]?.trim();
  return person ? `${v}) ${person}` : v;
}

export type ReviewTeil = { n: number; head: string; rows: { id: string; stem: string; your: string; correct: string; ok: boolean; why: string }[] };

/** after submit only: per part, the learner's answer, the right answer and the why */
export function reviewTest(p: TestPayload, response: unknown): { teile: ReviewTeil[]; correct: number; total: number } {
  const answers = ((response as { answers?: Record<string, unknown> } | null)?.answers ?? {}) as Record<string, unknown>;
  const teile = p.teile.map((t) => ({
    n: t.n,
    head: t.head,
    rows: t.items.map((i) => {
      const v = typeof answers[i.id] === "string" ? String(answers[i.id]).trim() : "";
      return { id: i.id, stem: i.stem, your: display(t, i, v), correct: display(t, i, i.answer), ok: v === i.answer, why: i.why };
    }),
  }));
  const rows = teile.flatMap((t) => t.rows);
  return { teile, correct: rows.filter((r) => r.ok).length, total: rows.length };
}

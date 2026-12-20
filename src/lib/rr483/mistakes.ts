/**
 * RR-483 · the mistake book and its spaced review, computed from the learner's own scored attempts (no new table):
 *   - every objective question the learner got WRONG in their latest attempt at it is in the book;
 *   - a question answered right in a later attempt leaves the book;
 *   - review dates follow fixed spaced intervals after the latest miss: 1, 3, 7, 14, 30 days by the number of misses.
 * Pure: the page passes the attempts in.
 */
import { isFrTest, type TestPayload } from "../rr423/content";
import { reviewTest } from "../rr423/test";

export const INTERVAL_DAYS = [1, 3, 7, 14, 30] as const;
const DAY = 86_400_000;

export type AttemptIn = { itemId: string; title: string; submittedAt: Date; response: unknown; payload: unknown; testHref: string | null };
export type Mistake = { key: string; title: string; stem: string; your: string; correct: string; why: string; misses: number; lastMiss: Date; due: Date; href: string | null };

type Q = { key: string; stem: string; your: string; correct: string; why: string; ok: boolean };

function questionsOf(a: AttemptIn): Q[] {
  if (isFrTest(a.payload)) {
    const r = reviewTest(a.payload as TestPayload, a.response);
    return r.teile.flatMap((t) => t.rows.map((x) => ({ key: `${a.itemId}#${x.id}`, stem: x.stem, your: x.your, correct: x.correct, why: x.why, ok: x.ok })));
  }
  const p = a.payload as { questions?: { id: string; stem: string; answer: string; options?: { id: string; text: string }[]; explanation?: string }[] } | null;
  const ans = ((a.response as { answers?: Record<string, unknown> } | null)?.answers ?? {}) as Record<string, unknown>;
  return (p?.questions ?? []).map((q) => {
    const v = typeof ans[q.id] === "string" ? String(ans[q.id]) : "";
    const label = (id: string) => q.options?.find((o) => o.id === id)?.text ?? (id === "true" ? "Vrai" : id === "false" ? "Faux" : id);
    return { key: `${a.itemId}#${q.id}`, stem: q.stem, your: v ? label(v) : "—", correct: label(q.answer), why: q.explanation ?? "", ok: v.trim() === q.answer.trim() };
  });
}

export function mistakeBook(attempts: AttemptIn[], now = new Date()): { due: Mistake[]; later: Mistake[] } {
  const hist = new Map<string, { q: Q; a: AttemptIn }[]>();
  for (const a of [...attempts].sort((x, y) => x.submittedAt.getTime() - y.submittedAt.getTime()))
    for (const q of questionsOf(a)) hist.set(q.key, [...(hist.get(q.key) ?? []), { q, a }]);
  const out: Mistake[] = [];
  for (const [key, h] of hist) {
    const last = h[h.length - 1];
    if (last.q.ok) continue; // answered right last time: out of the book
    const misses = h.filter((x) => !x.q.ok).length;
    const due = new Date(last.a.submittedAt.getTime() + INTERVAL_DAYS[Math.min(misses, INTERVAL_DAYS.length) - 1] * DAY);
    out.push({ key, title: last.a.title, stem: last.q.stem, your: last.q.your, correct: last.q.correct, why: last.q.why, misses, lastMiss: last.a.submittedAt, due, href: last.a.testHref });
  }
  out.sort((x, y) => x.due.getTime() - y.due.getTime());
  return { due: out.filter((m) => m.due <= now), later: out.filter((m) => m.due > now) };
}

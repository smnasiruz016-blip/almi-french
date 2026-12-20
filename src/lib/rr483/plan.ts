/**
 * RR-483 · what the owner's create-only write does, decided by pure functions (tested without a database).
 *   - new FrenchItem rows only (allRows(): 10 whole-test sections + 26 Expression tasks of the 2026 mocks);
 *   - a row whose id is already live and equal → "already" (a second run does nothing);
 *   - a row whose id is live but differs, or whose (level, skill, title) is already live under another id → BLOCKED (never
 *     overwritten: a change to a live row needs the owner's GREEN);
 *   - a CO section whose clips are not ALL present and listen-checked is written INACTIVE and listed.
 * Nothing else is touched: no update, no delete, no deactivation, no table change.
 */
import { allRows, type Rr483Row } from "./bank";
import { sameJson } from "../rr423/plan";
import { clipOfLines } from "../rr423/clip-for-item";
import type { TestPayload } from "../rr423/content";

export type Target = Rr483Row & { active: boolean; failedClips: string[] };
export type Live = { id: string; level: string; skill: string; taskType: string; examFamily: string | null; title: string; prompt: string; payload: unknown; topicTag: string; timeLimitSeconds: number; active: boolean };
export type Decision = { kind: "create"; row: Target } | { kind: "already"; row: Target } | { kind: "blocked"; row: Target; reason: string };

export function targets(clipOk: (id: string) => boolean, rows: Rr483Row[] = allRows()): Target[] {
  return rows.map((r) => {
    const failed: string[] = [];
    if (r.skill === "COMPREHENSION_ORALE")
      for (const x of (r.payload as TestPayload).teile.flatMap((t) => t.texts)) {
        const c = clipOfLines(x.lines ?? []);
        if (!x.lines?.length || !clipOk(c.id)) failed.push(c.id);
      }
    return { ...r, active: failed.length === 0, failedClips: failed };
  });
}

const k3 = (l: string, s: string, t: string) => `${l}|${s}|${t}`;

export function decide(target: Target[], live: Live[]): Decision[] {
  const byId = new Map(live.map((l) => [l.id, l]));
  const byKey = new Map(live.map((l) => [k3(l.level, l.skill, l.title), l]));
  return target.map((r): Decision => {
    const l = byId.get(r.id);
    if (l) {
      const eq = l.level === r.level && l.skill === r.skill && l.taskType === r.taskType && l.examFamily === r.examFamily && l.title === r.title && l.prompt === r.prompt && l.topicTag === r.topicTag && l.timeLimitSeconds === r.timeLimitSeconds && l.active === r.active && sameJson(l.payload, r.payload);
      return eq ? { kind: "already", row: r } : { kind: "blocked", row: r, reason: "a row with this id is live but differs (changing a live row needs the owner's GREEN)" };
    }
    const twin = byKey.get(k3(r.level, r.skill, r.title));
    return twin ? { kind: "blocked", row: r, reason: `"${r.title}" is already live as ${twin.id}` } : { kind: "create", row: r };
  });
}

/** active rows per exam family × skill, before → after */
export function counts(live: Live[], d: Decision[]) {
  const key = (r: { examFamily: string | null; skill: string }) => `${r.examFamily ?? "shared"} ${r.skill}`;
  const before: Record<string, number> = {};
  for (const l of live) if (l.active) before[key(l)] = (before[key(l)] ?? 0) + 1;
  const after = { ...before };
  for (const x of d) if (x.kind === "create" && x.row.active) after[key(x.row)] = (after[key(x.row)] ?? 0) + 1;
  return { before, after };
}

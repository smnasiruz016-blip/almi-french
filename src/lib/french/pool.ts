// THE POOL RULE — which items a given exam door may be served.
//
// Reading and Listening items are SHARED across every door (examFamily = null);
// Writing and Speaking are authored per exam family. So a door sees: shared items
// + its own family's items, and nothing else.
//
// WHY THIS LIVES IN ITS OWN FILE, AS A PLAIN PREDICATE.
// The rule used to be expressed only as a Prisma `where` clause
// (`OR: [{ examFamily: null }, { examFamily: fam }]`). A proof of the runner then
// has two bad options: query the database (needs production credentials that are
// Vercel-sensitive by design), or re-write the rule in the test — and a test that
// re-implements the rule proves nothing about the rule that ships.
//
// So the family rule is a PURE FUNCTION that production actually calls. The DB
// query narrows on (level, skill, active) — indexed, cheap — and this predicate
// makes the family decision, in the app and in the proof, from one definition.
// If this function is wrong, both the product and the proof are wrong together;
// they can never quietly disagree.

import type { ExamFamily } from "@prisma/client";

/** Does this item belong to the pool a `fam` door may serve?
 *  Shared items (examFamily null/undefined) always qualify. */
export function inFamilyPool(
  item: { examFamily?: ExamFamily | null },
  fam: ExamFamily,
): boolean {
  return item.examFamily == null || item.examFamily === fam;
}

/** Steps a run aims for. Objective skills are cheap to mark, so runs are longer;
 *  productive skills each cost an AI grade, so runs are shorter. Mirrors celpip's
 *  PRACTICE_SET_STEPS split between DETERMINISTIC and AI-scored task types. */
export const STEPS_OBJECTIVE = 8;
export const STEPS_PRODUCTIVE = 3;

/** A run must never promise more steps than the pool can serve without repeating.
 *  Shared with the proof so "never over-promises" is checked against the real rule. */
export function plannedSteps(objective: boolean, poolSize: number): number {
  return Math.min(objective ? STEPS_OBJECTIVE : STEPS_PRODUCTIVE, poolSize);
}

// ── RR-450 · THE LEARNER'S SWEEP ───────────────────────────────────────────────────────────────────────────────
// Before: each step drew uniformly at random from the cell, excluding only this run's items, with no memory across
// runs, so a learner could meet the same item run after run while others never came up. Now every learner has their
// own order of the cell (a seeded shuffle keyed by learner + family + level + skill: varied between learners, stable
// for one), and each run continues where the last one stopped: "Next set" serves the next unseen items, and only when
// the learner has seen the whole pool does a new round start. Every item of every cell, and so every task type, is
// reached in ceil(pool / run length) sets. Pure functions, so the gate proves the code that ships.

/** FNV-1a 32-bit. */
export function hashSeed(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** The learner's own order of a pool: sorted ids, then a seeded Fisher–Yates shuffle (mulberry32). */
export function learnerOrder(ids: readonly string[], seedKey: string): string[] {
  const out = [...ids].sort();
  let a = hashSeed(seedKey);
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The pool ids seen in the learner's CURRENT round, from their earlier runs (oldest first). A round ends when every
 *  pool id has been seen; ids no longer in the pool are ignored. */
export function seenThisRound(pool: readonly string[], history: readonly string[]): Set<string> {
  const inPool = new Set(pool);
  let seen = new Set<string>();
  for (const id of history) {
    if (!inPool.has(id)) continue;
    seen.add(id);
    if (seen.size === inPool.size) seen = new Set();
  }
  return seen;
}

/** The next item: the first in the learner's order not yet seen this round and not served in this run; when the round
 *  is used up mid-run, the first not served in this run (a new round). null only when this run has served the pool. */
export function nextPick(order: readonly string[], seenRound: ReadonlySet<string>, servedRun: readonly string[]): string | null {
  const run = new Set(servedRun);
  return order.find((id) => !seenRound.has(id) && !run.has(id)) ?? order.find((id) => !run.has(id)) ?? null;
}

export const sweepKey = (userId: string, fam: string, level: string, skill: string) => `${userId}|${fam}|${level}|${skill}`;

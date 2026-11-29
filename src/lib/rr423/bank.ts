/**
 * RR-423 · the (level|skill|title) keys of the 70 whole-test rows (append.ts's own key), and nothing else.
 *
 * THESE ROWS ARE NOT PART OF THE SEED BANK. The build's seed (scripts/seed/append.ts, `seed:prod`) never inserts them: they reach
 * the database only through the owner block (scripts/rr423/apply-rr423.ts). append.ts reads these keys for the same reason it reads
 * the RR-401 factory keys: once the owner has written the rows, its reconcile phase must NOT deactivate them as "absent from the
 * bank" (70 rows are under its 120-row / 15 % safety limit, so it would do it silently on the next deploy), and its verify phase
 * must count them. Before the owner's write, no such row is live and both phases behave exactly as before.
 */
import { allTests, MODULE_SKILL, testTitle } from "./content";

export const RR423_ROWS = allTests().map((r) => ({ level: r.exam.level as string, skill: MODULE_SKILL[r.module] as string, title: testTitle(r.exam, r.module, r.test.n) }));
export const RR423_KEYS = new Set(RR423_ROWS.map((r) => `${r.level}|${r.skill}|${r.title}`));

// RR-483b · READ-ONLY replica of the build's `seed:prod` (scripts/seed/append.ts): what the next build would insert, deactivate,
// and whether its verify would pass, against the live DB, without writing anything.
//   node run-apply-fr.mjs almi-french <wt> scripts/rr483b/seed-prod-readonly.mts
import { prisma443 } from "../rr423/db-443";
import { ITEMS as A1 } from "../seed/a1";
import { ITEMS as A2 } from "../seed/a2";
import { ITEMS as B1 } from "../seed/b1";
import { ITEMS as B2 } from "../seed/b2";
import { ITEMS as C1 } from "../seed/c1";
import { ITEMS as C2 } from "../seed/c2";
import { FACTORY_KEYS } from "../../src/lib/factory/bank";
import { expectedCells, keptKeys } from "../../src/lib/factory/build-seed";
import { RR423_KEYS } from "../../src/lib/rr423/bank";
import { RR483_KEYS } from "../../src/lib/rr483/bank";

const db = prisma443();
const key = (r: { level: string; skill: string; title: string }) => `${r.level}|${r.skill}|${r.title}`;
async function main() {
  const ALL = [...A1, ...A2, ...B1, ...B2, ...C1, ...C2];
  const all = await db.frenchItem.findMany({ select: { id: true, level: true, skill: true, title: true, active: true } });
  const anyKey = new Set(all.map((r) => key(r)));
  const wouldCreate = ALL.filter((i) => !FACTORY_KEYS.has(key({ level: String(i.level), skill: String(i.skill), title: String(i.title) })) && !anyKey.has(key({ level: String(i.level), skill: String(i.skill), title: String(i.title) })));
  console.log(`seed:append (read-only) — would create ${wouldCreate.length}, already present ${ALL.length - wouldCreate.length} (bank ${ALL.length})`);
  const bankKeys = keptKeys(ALL.map((i) => ({ level: String(i.level), skill: String(i.skill), title: String(i.title) })), new Set([...FACTORY_KEYS, ...RR423_KEYS, ...RR483_KEYS]));
  const live = all.filter((r) => r.active);
  const obsolete = live.filter((r) => !bankKeys.has(key(r)));
  console.log(`seed:reconcile (read-only) — would deactivate ${obsolete.length} of ${live.length} active rows`);
  const factoryLive = live.filter((r) => FACTORY_KEYS.has(key(r)) || RR423_KEYS.has(key(r)) || RR483_KEYS.has(key(r)));
  const expected = expectedCells(ALL.map((i) => ({ level: String(i.level), skill: String(i.skill) })), factoryLive.map((r) => ({ level: String(r.level), skill: String(r.skill) })));
  const actual: Record<string, number> = {};
  for (const r of live) actual[`${r.level}.${r.skill}`] = (actual[`${r.level}.${r.skill}`] ?? 0) + 1;
  const keys = [...new Set([...Object.keys(expected), ...Object.keys(actual)])].sort();
  const drift = keys.filter((k) => (expected[k] ?? 0) !== (actual[k] ?? 0));
  console.log(drift.length ? `seed:verify (read-only) — WOULD FAIL: ${drift.map((k) => `${k} bank ${expected[k] ?? 0} live ${actual[k] ?? 0}`).join("; ")}` : `seed:verify (read-only) — would pass: ${live.length} active items across ${keys.length} cells`);
}
main().then(() => db.$disconnect(), async (e) => { console.log("FAILED", String(e?.message ?? e).slice(0, 300)); await db.$disconnect(); process.exit(1); });

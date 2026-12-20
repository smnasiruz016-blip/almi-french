// RR-495 · read-only export of the FrenchItem bank (all rows, active or not) for the final audit: counts, blind re-solve,
// near-duplicate check, audio list. Writes nothing to the database.
//   node run-apply-fr.mjs almi-french <wt> scripts/rr495/export-ro.mts <out.json>
import { writeFileSync } from "node:fs";
import { prisma443 } from "../rr423/db-443";

const out = process.argv[2];
if (!out) { console.log("usage: export-ro.mts <out.json>"); process.exit(2); }
const db = prisma443();
async function main() {
  const rows = await db.frenchItem.findMany({ orderBy: { id: "asc" } });
  writeFileSync(out, JSON.stringify(rows, null, 1));
  const active = rows.filter((r) => r.active);
  const by = new Map<string, number>();
  for (const r of active) by.set(`${r.level} ${r.skill}`, (by.get(`${r.level} ${r.skill}`) ?? 0) + 1);
  console.log(`rows ${rows.length} · active ${active.length}`);
  for (const [k, n] of [...by].sort()) console.log(`  ${k}: ${n}`);
}
main().catch((e) => { console.error(`STOPPED: ${String((e as Error)?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, "[url hidden]").slice(0, 500)}`); process.exitCode = 1; }).finally(() => db.$disconnect());

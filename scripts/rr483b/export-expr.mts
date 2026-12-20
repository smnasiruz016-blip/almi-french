// RR-483b · READ-ONLY export of every EXPRESSION row (writing + speaking) of the production bank: content only, no user data.
//   node run-apply-fr.mjs almi-french <worktree> scripts/rr483b/export-expr.mts <outFile>
import { writeFileSync } from "node:fs";
import { prisma443 } from "../rr423/db-443";

const db = prisma443();
async function main() {
  const rows = await db.frenchItem.findMany({
    where: { skill: { in: ["EXPRESSION_ECRITE", "EXPRESSION_ORALE"] } },
    select: { id: true, level: true, skill: true, taskType: true, examFamily: true, title: true, prompt: true, guidanceNote: true, topicTag: true, active: true, timeLimitSeconds: true, payload: true },
    orderBy: { id: "asc" },
  });
  writeFileSync(process.argv[2], JSON.stringify(rows, null, 1));
  console.log(`exported ${rows.length} expression rows (active ${rows.filter((r) => r.active).length})`);
}
main().then(() => db.$disconnect(), async (e) => { console.log("FAILED", String(e?.message ?? e).slice(0, 300)); await db.$disconnect(); process.exit(1); });

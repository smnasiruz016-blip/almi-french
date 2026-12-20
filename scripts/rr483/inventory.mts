// RR-483 STEP 0 · READ-ONLY live inventory of the production item bank (no write, no update, no delete).
//   node run-apply.mjs almi-french <worktree> scripts/rr483/inventory.mts [--out <file>]
// Counts active / inactive rows per exam family × skill × level, per topicTag, and exports the ids, titles and a text
// fingerprint of every row (no secret, no user data) so the import can be checked for id clashes and near-duplicates.
import { writeFileSync } from "node:fs";
import { prisma443 } from "../rr423/db-443";

const db = prisma443();
async function main() {
  const rows = await db.frenchItem.findMany({
    select: { id: true, level: true, skill: true, taskType: true, examFamily: true, title: true, topicTag: true, active: true, timeLimitSeconds: true, payload: true },
  });
  const by = (f: (r: (typeof rows)[number]) => string) => {
    const m: Record<string, { active: number; inactive: number }> = {};
    for (const r of rows) {
      const k = f(r);
      m[k] ??= { active: 0, inactive: 0 };
      m[k][r.active ? "active" : "inactive"]++;
    }
    return Object.fromEntries(Object.entries(m).sort());
  };
  console.log(`FrenchItem rows: ${rows.length} (active ${rows.filter((r) => r.active).length})`);
  console.log("per family × skill:", JSON.stringify(by((r) => `${r.examFamily ?? "shared"} ${r.skill}`), null, 1));
  console.log("per topicTag:", JSON.stringify(by((r) => r.topicTag), null, 1));
  const tests = rows.filter((r) => r.topicTag === "rr423-test");
  console.log(`whole-test rows: ${tests.length}; per exam:`, JSON.stringify(by((r) => (r.topicTag === "rr423-test" ? String((r.payload as { exam?: string })?.exam) + " " + r.skill : "-")), null, 1));
  const attempts = await db.frenchAttempt.count();
  console.log(`FrenchAttempt rows: ${attempts}`);
  const out = process.argv.indexOf("--out");
  if (out > 0) {
    writeFileSync(process.argv[out + 1], JSON.stringify(rows.map((r) => ({ id: r.id, level: r.level, skill: r.skill, taskType: r.taskType, examFamily: r.examFamily, title: r.title, topicTag: r.topicTag, active: r.active, timeLimitSeconds: r.timeLimitSeconds, payload: r.payload }))));
    console.log(`exported ${rows.length} rows`);
  }
}
main().catch((e) => { console.error(String((e as Error)?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, "[url hidden]").slice(0, 500)); process.exitCode = 1; }).finally(() => db.$disconnect());

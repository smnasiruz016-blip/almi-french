// RR-483c · local, read-only: on an export of the live expression rows, every ACTIVE row carries exactly the label its own targets
// call for (practice when not official, none when official).
//   npx tsx scripts/rr483c/check-live-labels.mts <expr-live.json>
import { readFileSync } from "node:fs";
import { relabel } from "../../src/lib/rr483c/official-targets";

type R = { id: string; level: string; skill: string; examFamily: string | null; title: string; active: boolean; payload: Record<string, unknown> };
const rows: R[] = JSON.parse(readFileSync(process.argv[2], "utf8"));
let ok = 0, practice = 0;
const bad: string[] = [];
for (const r of rows.filter((x) => x.active)) {
  const want = relabel(r, r.payload);
  if (want.targetKind === r.payload.targetKind && want.timingKind === r.payload.timingKind) ok++;
  else bad.push(`${r.id} ${r.examFamily} ${r.level} ${r.title}: has ${String(r.payload.targetKind ?? r.payload.timingKind)} wants ${String(want.targetKind ?? want.timingKind)}`);
  if (r.payload.targetKind === "practice" || r.payload.timingKind === "practice") practice++;
}
console.log(`active expression rows: ${ok + bad.length} · label right: ${ok} · wrong: ${bad.length} · labelled practice: ${practice}`);
for (const b of bad) console.log(`  ${b}`);
process.exitCode = bad.length ? 1 : 0;

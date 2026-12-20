// RR-483c · local, read-only: how the round-2 "180 unlabelled rows" split after the official-targets write.
//   npx tsx scripts/rr483c/count-180.mts <export-before.json> <official-write.txt> <practice-dry.txt>
import { readFileSync } from "node:fs";
import { practiceLabelled, inRound1Green } from "../../src/lib/rr483b/practice-target";

type R = { id: string; level: string; skill: string; examFamily: string | null; title: string; prompt: string; active: boolean; payload: Record<string, unknown> };
const rows: R[] = JSON.parse(readFileSync(process.argv[2], "utf8"));
const set180 = rows.filter((r) => r.active && !r.id.startsWith("rr483-") && !inRound1Green(r) && practiceLabelled(r));
const offTxt = readFileSync(process.argv[3], "utf8");
const ids = (txt: string, re: RegExp) => new Set([...txt.matchAll(re)].map((m) => m[1]));
const official = ids(offTxt, /^ {2}(cm[a-z0-9]+) \|/gm);
const notDone = ids(offTxt, /^ {2}NOT CHANGED (cm[a-z0-9]+)/gm);
const label = ids(readFileSync(process.argv[4], "utf8"), /^ {2}(cm[a-z0-9]+) \|/gm);
let madeOfficial = 0, stillPractice = 0, notDoneLabelled = 0, labelled = 0;
const other: string[] = [];
for (const r of set180) {
  const line = offTxt.split("\n").find((l) => l.startsWith(`  ${r.id} |`));
  if (line) { if (/NEW .*\[practice\]/.test(line)) stillPractice++; else madeOfficial++; }
  else if (label.has(r.id)) { if (notDone.has(r.id)) notDoneLabelled++; else labelled++; }
  else other.push(`${r.id} ${r.title}`);
}
console.log(`round-2 rule set (active, unlabelled, outside the round-1 groups): ${set180.length}`);
console.log(`  now official, no label needed: ${madeOfficial}`);
console.log(`  official speaking time, preparation not stated officially, labelled by the official write: ${stillPractice}`);
console.log(`  DALF orals left at their own timing, labelled now: ${notDoneLabelled}`);
console.log(`  other rows labelled now: ${labelled}`);
console.log(`  unexplained: ${other.length}`);
for (const o of other) console.log(`    ${o}`);
console.log(`practice dry run rows: ${label.size}; outside the round-2 set: ${[...label].filter((i) => !set180.some((r) => r.id === i)).length}; official rows in the write: ${official.size}`);

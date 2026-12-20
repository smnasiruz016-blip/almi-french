// RR-483b · local, read-only: classify an exported list of expression rows (from export-expr.mts) with the practice-target rule.
//   npx tsx scripts/rr483b/classify.mts <expr-live.json>
import { readFileSync } from "node:fs";
import { practiceLabelled, inRound1Green } from "../../src/lib/rr483b/practice-target";

type R = { id: string; level: string; skill: string; examFamily: string | null; title: string; prompt: string; active: boolean; payload: Record<string, unknown> };
const rows: R[] = JSON.parse(readFileSync(process.argv[2], "utf8"));
const groups: Record<string, number> = {};
let change = 0, prompts = 0, inactive = 0, green = 0;
for (const r of rows) {
  const n = practiceLabelled(r);
  if (!n) continue;
  if (!r.active) { inactive++; continue; }
  change++;
  if (inRound1Green(r)) green++;
  if (n.prompt !== r.prompt) prompts++;
  const p = r.payload;
  const k = r.skill === "EXPRESSION_ECRITE" ? `${r.examFamily} ${r.level} EE ${p.wordMin}–${p.wordMax}` : `${r.examFamily} ${r.level} EO prep ${p.prepSeconds} / speak ${p.speakSeconds}`;
  const g = `${inRound1Green(r) ? "GREEN  " : "unnamed"} ${k}`;
  groups[g] = (groups[g] ?? 0) + 1;
}
for (const [k, v] of Object.entries(groups).sort()) console.log(`${String(v).padStart(3)}  ${k}`);
console.log(`round-1 GREEN groups: ${green} rows; unnamed: ${change - green}`);
console.log(`active rows to label: ${change} (prompts relabelled: ${prompts}); inactive rows the rule would label (left alone): ${inactive}`);
console.log(`rr483 rows the rule would label: ${rows.filter((r) => r.id.startsWith("rr483-") && practiceLabelled(r)).map((r) => r.id).join(", ") || "none"}`);

// RR-483b · one-off: label the seed sources (scripts/seed/<level>.ts) with the SAME rule the live write used, applied to each seed
// row's OWN targets: a row in the round-1 GREEN groups whose target is not official gets `targetKind: "practice"` (writing) or
// `timingKind: "practice"` (speaking) at the end of its payload line, and a prompt "(N–M mots)" names it a practice target.
//   npx tsx scripts/rr483b/fix-seed-sources.mts
// Refuses when a title is not found exactly once in its level file, or when the payload is not on one line.
import { readFileSync, writeFileSync } from "node:fs";
import { ITEMS as A1 } from "../seed/a1";
import { ITEMS as A2 } from "../seed/a2";
import { ITEMS as B1 } from "../seed/b1";
import { ITEMS as B2 } from "../seed/b2";
import { ITEMS as C1 } from "../seed/c1";
import { ITEMS as C2 } from "../seed/c2";
import { inRound1Green, practiceLabelled } from "../../src/lib/rr483b/practice-target";

const files: Record<string, string> = {};
const read = (lvl: string) => (files[lvl] ??= readFileSync(`scripts/seed/${lvl.toLowerCase()}.ts`, "utf8"));
let edits = 0, prompts = 0;
for (const i of [...A1, ...A2, ...B1, ...B2, ...C1, ...C2]) {
  const r = { examFamily: (i.examFamily as string | null) ?? null, level: String(i.level), skill: String(i.skill), prompt: String(i.prompt), payload: JSON.parse(JSON.stringify(i.payload ?? {})) };
  if (!inRound1Green(r)) continue;
  const n = practiceLabelled(r);
  if (!n) continue;
  const s = read(r.level);
  const needle = `title: ${JSON.stringify(i.title)},`;
  const at = s.indexOf(needle);
  if (at < 0 || s.indexOf(needle, at + 1) >= 0) throw new Error(`title not found exactly once in ${r.level}: ${i.title}`);
  if (!s.slice(s.lastIndexOf("{\n", at), at).includes(`skill: "${r.skill}"`)) throw new Error(`skill mismatch for ${i.title}`);
  const pIdx = s.indexOf("payload: {", at);
  const lineEnd = s.indexOf("\n", pIdx);
  let line = s.slice(pIdx, lineEnd);
  if (!line.endsWith(" },")) throw new Error(`payload of ${i.title} is not on one line`);
  const kind = r.skill === "EXPRESSION_ECRITE" ? "targetKind" : "timingKind";
  if (line.includes(`${kind}:`)) throw new Error(`already labelled: ${i.title}`);
  line = line.slice(0, -3) + `, ${kind}: "practice" },`;
  let head = s.slice(0, pIdx);
  if (n.prompt !== r.prompt) {
    const old = `prompt: ${JSON.stringify(r.prompt)},`;
    const seg = head.slice(at);
    if (!seg.includes(old)) throw new Error(`prompt line not found for ${i.title}`);
    head = head.slice(0, at) + seg.replace(old, `prompt: ${JSON.stringify(n.prompt)},`);
    prompts++;
  }
  files[r.level] = head + line + s.slice(lineEnd);
  edits++;
}
for (const [lvl, s] of Object.entries(files)) writeFileSync(`scripts/seed/${lvl.toLowerCase()}.ts`, s);
console.log(`labelled ${edits} seed rows (prompts relabelled ${prompts}) in ${Object.keys(files).length} files`);

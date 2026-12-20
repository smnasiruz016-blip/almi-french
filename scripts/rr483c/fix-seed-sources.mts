// RR-483c · one-off: make the seed sources (scripts/seed/<level>.ts) give what production now holds, so a reseed brings back
// neither the old targets nor the old labels.
//   - the 79 rows of src/lib/rr483c/official-targets.ts: withOfficialTarget() applied to the SEED row (official values; TEF keeps
//     the live preparation, which is not stated officially: --live gives it);
//   - every other seed expression row: the practice label by the rule, on its own targets (relabel()), and a prompt
//     "(N–M mots)" named a practice target.
//   npx tsx scripts/rr483c/fix-seed-sources.mts <expr-live-after.json>
// Edits only these payload keys: wordMin, wordMax, prepSeconds, speakSeconds, targetKind, timingKind (and the prompt line).
// Refuses when a title is not found exactly once in its level file, or when a payload is not on one line.
import { readFileSync, writeFileSync } from "node:fs";
import { ITEMS as A1 } from "../seed/a1";
import { ITEMS as A2 } from "../seed/a2";
import { ITEMS as B1 } from "../seed/b1";
import { ITEMS as B2 } from "../seed/b2";
import { ITEMS as C1 } from "../seed/c1";
import { ITEMS as C2 } from "../seed/c2";
import { OFFICIAL_TASK_OF, keyOf, relabel, withOfficialTarget } from "../../src/lib/rr483c/official-targets";
import { labelPromptRange, PRACTICE } from "../../src/lib/rr483b/practice-target";

type L = { level: string; skill: string; title: string; active: boolean; payload: Record<string, unknown> };
const live: L[] = JSON.parse(readFileSync(process.argv[2], "utf8"));
const liveByKey = new Map(live.filter((r) => r.active).map((r) => [keyOf(r), r]));
const KEYS = ["wordMin", "wordMax", "prepSeconds", "speakSeconds", "targetKind", "timingKind"] as const;

const files: Record<string, string> = {};
const read = (lvl: string) => (files[lvl] ??= readFileSync(`scripts/seed/${lvl.toLowerCase()}.ts`, "utf8"));
let edits = 0, prompts = 0, official = 0;
for (const i of [...A1, ...A2, ...B1, ...B2, ...C1, ...C2]) {
  const skill = String(i.skill);
  if (!skill.startsWith("EXPRESSION")) continue;
  const r = { examFamily: (i.examFamily as string | null) ?? null, level: String(i.level), skill, title: String(i.title), prompt: String(i.prompt), payload: JSON.parse(JSON.stringify(i.payload ?? {})) as Record<string, unknown> };
  let want: { prompt: string; payload: Record<string, unknown> };
  if (OFFICIAL_TASK_OF.get(keyOf(r))) {
    const lv = liveByKey.get(keyOf(r));
    const base = { ...r, payload: { ...r.payload } };
    if (lv && typeof lv.payload.prepSeconds === "number" && OFFICIAL_TASK_OF.get(keyOf(r))!.startsWith("tef-") && skill === "EXPRESSION_ORALE") base.payload.prepSeconds = lv.payload.prepSeconds;
    want = withOfficialTarget(base)!;
    official++;
  } else {
    const payload = relabel(r, r.payload);
    const labelled = payload.targetKind === PRACTICE || payload.timingKind === PRACTICE;
    want = { prompt: labelled ? labelPromptRange(r.prompt) : r.prompt, payload };
  }
  const changedKeys = KEYS.filter((k) => JSON.stringify(r.payload[k]) !== JSON.stringify(want.payload[k]));
  if (!changedKeys.length && want.prompt === r.prompt) continue;
  const s = read(r.level);
  const needle = `title: ${JSON.stringify(r.title)},`;
  const at = s.indexOf(needle);
  if (at < 0 || s.indexOf(needle, at + 1) >= 0) throw new Error(`title not found exactly once in ${r.level}: ${r.title}`);
  if (!s.slice(s.lastIndexOf("{\n", at), at).includes(`skill: "${skill}"`)) throw new Error(`skill mismatch for ${r.title}`);
  const pIdx = s.indexOf("payload: {", at);
  const lineEnd = s.indexOf("\n", pIdx);
  let line = s.slice(pIdx, lineEnd);
  if (!line.endsWith(" },")) throw new Error(`payload of ${r.title} is not on one line`);
  for (const k of changedKeys) {
    const v = want.payload[k];
    const re = new RegExp(`([{,]) ${k}: (?:"[^"]*"|-?\\d+|null)(?=[, ])`);
    if (re.test(line)) line = v === undefined ? line.replace(re, (_m, c) => (c === "{" ? "{" : "")).replace(/\{,/, "{") : line.replace(re, (_m, c) => `${c} ${k}: ${JSON.stringify(v)}`);
    else if (v !== undefined) line = line.slice(0, -3) + `, ${k}: ${JSON.stringify(v)} },`;
    else throw new Error(`${r.title}: cannot remove ${k}`);
  }
  let head = s.slice(0, pIdx);
  if (want.prompt !== r.prompt) {
    const old = `prompt: ${JSON.stringify(r.prompt)},`;
    const seg = head.slice(at);
    if (!seg.includes(old)) throw new Error(`prompt line not found for ${r.title}`);
    head = head.slice(0, at) + seg.replace(old, `prompt: ${JSON.stringify(want.prompt)},`);
    prompts++;
  }
  files[r.level] = head + line + s.slice(lineEnd);
  edits++;
}
for (const [lvl, s] of Object.entries(files)) writeFileSync(`scripts/seed/${lvl.toLowerCase()}.ts`, s);
console.log(`edited ${edits} seed rows (official-target rows seen ${official}, prompts relabelled ${prompts}) in ${Object.keys(files).length} files`);

// RR-483c gate (build): official targets + practice labels in the seed, and the signed-in trial text. File-only: never reads the DB.
//   O1 each of the 79 rows of src/lib/rr483c/official-targets.ts is in the seed exactly once, and every row with an official task
//      holds that task's official values (official.ts): words min/max, speaking time, and the preparation where it is stated
//   O2 every seed expression row carries exactly the label its own targets call for: "practice" when not official, none when official
//   O3 the TEF rows whose preparation is not stated officially keep a preparation and say "practice" (never shown as official)
//   O4 the practice timing line says when the speaking time itself is the official one (Composer)
//   T1 the trial-text test (scripts/rr483c/trial-text.test.mts) passes: run separately in the build
//   npx tsx scripts/gates/rr483c-french-gate.mts              → GREEN or RED with the rule that failed
//   npx tsx scripts/gates/rr483c-french-gate.mts --red=all    → each injected fault must turn the gate RED by its own rule
import { readFileSync } from "node:fs";
import { ITEMS as A1 } from "../seed/a1";
import { ITEMS as A2 } from "../seed/a2";
import { ITEMS as B1 } from "../seed/b1";
import { ITEMS as B2 } from "../seed/b2";
import { ITEMS as C1 } from "../seed/c1";
import { ITEMS as C2 } from "../seed/c2";
import { OFFICIAL_TASK_OF, keyOf, officialTask, relabel } from "../../src/lib/rr483c/official-targets";

type Row = { level: string; skill: string; title: string; examFamily: string | null; prompt: string; payload: Record<string, unknown> };
type World = { rows: Row[]; composer: string };

function load(): World {
  const rows = [...A1, ...A2, ...B1, ...B2, ...C1, ...C2]
    .filter((i) => i.active !== false && String(i.skill).startsWith("EXPRESSION"))
    .map((i) => ({ level: String(i.level), skill: String(i.skill), title: String(i.title), examFamily: (i.examFamily as string | null) ?? null, prompt: String(i.prompt), payload: JSON.parse(JSON.stringify(i.payload ?? {})) as Record<string, unknown> }));
  return { rows, composer: readFileSync("src/components/french/Composer.tsx", "utf8").replace(/\r\n/g, "\n") };
}

function check(w: World): string[] {
  const bad: string[] = [];
  const byKey = new Map<string, Row[]>();
  for (const r of w.rows) byKey.set(keyOf(r), [...(byKey.get(keyOf(r)) ?? []), r]);
  let official = 0;
  for (const [k, ref] of OFFICIAL_TASK_OF) {
    const hit = byKey.get(k) ?? [];
    if (hit.length !== 1) { bad.push(`O1 ${hit.length} seed rows for "${k}"`); continue; }
    if (!ref) continue;
    const r = hit[0], p = r.payload, t = officialTask(ref, r.skill);
    official++;
    if (t.kind === "writing") {
      if (p.wordMin !== t.task.min || (p.wordMax ?? null) !== t.task.max) bad.push(`O1 "${r.title}" holds ${p.wordMin}–${p.wordMax} words, official ${ref} is ${t.task.min}–${t.task.max ?? "(no max)"}`);
    } else {
      const speak = t.task.prepSeconds && !t.task.prepBefore ? t.task.totalSeconds - t.task.prepSeconds : t.task.totalSeconds;
      if (p.speakSeconds !== speak) bad.push(`O1 "${r.title}" speaks ${p.speakSeconds} s, official ${ref} is ${speak} s`);
      if (t.task.prepSeconds !== null && p.prepSeconds !== t.task.prepSeconds) bad.push(`O1 "${r.title}" prepares ${p.prepSeconds} s, official ${ref} is ${t.task.prepSeconds} s`);
      if (t.task.prepSeconds === null && (typeof p.prepSeconds !== "number" || p.timingKind !== "practice")) bad.push(`O3 "${r.title}": the official pages state no preparation, so the row's own preparation must be labelled practice`);
    }
  }
  if (official < 79) bad.push(`O1 only ${official} rows mapped to an official task (expected 79: RR-495 mapped the 8 DALF orals)`);
  for (const r of w.rows) {
    const want = relabel(r, r.payload);
    if (want.targetKind !== r.payload.targetKind) bad.push(`O2 "${r.title}" (${r.level} ${r.examFamily}) targetKind ${String(r.payload.targetKind)}, its ${r.payload.wordMin}–${r.payload.wordMax} calls for ${String(want.targetKind)}`);
    if (want.timingKind !== r.payload.timingKind) bad.push(`O2 "${r.title}" (${r.level} ${r.examFamily}) timingKind ${String(r.payload.timingKind)}, its ${r.payload.prepSeconds}/${r.payload.speakSeconds} calls for ${String(want.timingKind)}`);
  }
  if (!/officialSpeakUnstatedPrep\(examId, p\.speakSeconds, formatFor\)[\s\S]{0,200}official speaking time/.test(w.composer)) bad.push("O4 Composer does not say when the speaking time itself is official (TEF)");
  return bad;
}

const FAULTS: Record<string, [string, (w: World) => void]> = {
  "old-tcf-c2": ["O1", (w) => { const r = w.rows.find((x) => x.title === "TCF — Texte argumenté : l'utilité des humanités")!; r.payload = { ...r.payload, wordMin: 450, wordMax: 550, targetKind: "practice" }; }],
  "tef-max-back": ["O1", (w) => { const r = w.rows.find((x) => x.title === "TEF — Section A : lettre de réclamation")!; r.payload = { ...r.payload, wordMax: 120, targetKind: "practice" }; }],
  "tcf-t2-no-prep": ["O1", (w) => { const r = w.rows.find((x) => x.title === "TCF — Expression orale, tâche 2 : convaincre un interlocuteur")!; r.payload = { ...r.payload, prepSeconds: 0 }; }],
  "row-missing": ["O1", (w) => { w.rows = w.rows.filter((x) => x.title !== "DALF C1 — Essai : mémoire et oubli"); }],
  "tef-prep-official": ["O3", (w) => { const r = w.rows.find((x) => x.title === "TEF — Section B : technologie et quotidien")!; const p = { ...r.payload }; delete p.timingKind; r.payload = p; }],
  "false-label": ["O2", (w) => { const r = w.rows.find((x) => x.title === "TCF — Tâche 3 : ville et nature")!; r.payload = { ...r.payload, targetKind: "practice" }; }],
  "missing-label": ["O2", (w) => { const r = w.rows.find((x) => x.skill === "EXPRESSION_ECRITE" && x.payload.targetKind === "practice" && x.level === "B1")!; const p = { ...r.payload }; delete p.targetKind; r.payload = p; }],
  "composer-line": ["O4", (w) => { w.composer = w.composer.replace("official speaking time", "speaking time"); }],
};

const red = process.argv.find((a) => a.startsWith("--red="))?.slice(6);
if (red) {
  let ok = 0;
  for (const [name, [rule, inject]] of Object.entries(FAULTS)) {
    if (red !== "all" && red !== name) continue;
    const w = load(); inject(w);
    const bad = check(w);
    const own = bad.some((b) => b.startsWith(rule));
    console.log(`  ${own ? "RED (as it must)" : "NOT RED"}  ${name} → ${rule}: ${bad.find((b) => b.startsWith(rule)) ?? bad[0] ?? "(no failure)"}`);
    if (own) ok++;
  }
  const n = red === "all" ? Object.keys(FAULTS).length : 1;
  console.log(`RR-483c sabotage: ${ok}/${n} faults RED by their own rule`);
  process.exit(ok === n ? 0 : 1);
}
const bad = check(load());
if (bad.length) { console.error(`✗ RR-483c gate RED (${bad.length}):`); for (const b of bad.slice(0, 40)) console.error(`  ${b}`); process.exit(1); }
console.log(`✓ RR-483c gate GREEN: O1 79 rows in the seed, 79 at their official targets (RR-495: the 8 DALF orals on the official 30-minute slot) · O2 every expression row labelled by its own targets · O3 TEF preparation labelled practice · O4 official speaking time named`);

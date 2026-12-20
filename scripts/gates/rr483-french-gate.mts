// RR-483 gate: the 2026 mocks and the official format, checked on the PRODUCTION-CONSUMED source (src/lib/rr483/bank.ts = the
// rows the owner's write puts in the database; src/lib/rr483/official.ts = what every page shows; src/lib/french/nclc-tables.ts =
// what the scoring engines use; src/content/rr483-audio/manifest.json + public/audio/french = what the audio route serves),
// against the official values pinned HERE from FRENCH_official_specs_2026-12.md (read 2026-12-18).
//
//   C1 COUNTS     every exam version's item counts equal the specs; every mock section has exactly the official number of items
//   C2 TIMERS     section times, EO task timers and prep (TEF prep NOT stated: must stay null) equal the specs
//   C3 WORDS      every writing task's official min/max equals the specs (TEF: minimum only), and each mock EE row resolves to it
//   C4 KEYS       4 options, one key among them, a "why" for every item, and every «quoted» fragment of the why is in its document
//   C5 AUDIO      every CO document and every EO examiner prompt has a rendered clip (free Edge voice) whose file is present and
//                 unchanged; a clip not yet listen-checked is never served, and its CO row is written INACTIVE (src/lib/rr483/plan.ts)
//   C6 NCLC       the IRCC tables in official.ts equal the specs, and the engines' tables equal them (CO and CE coded separately)
//   C7 DUPES      no duplicate id, title, document text or question inside the pack, and no clash with any other bank key
//   C8 HONEST     TEF's play count stays unconfirmed (and the runner says so), the 2019–2023 TEF chart shows no values, scores say estimate
//
//   npx tsx scripts/gates/rr483-french-gate.mts              → GREEN, or RED with the rule that failed
//   npx tsx scripts/gates/rr483-french-gate.mts --red=all    → each injected fault must turn the gate RED by its own rule
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { allRows, PACK, type Rr483Row } from "../../src/lib/rr483/bank";
import { FORMATS, IRCC_TCF, IRCC_TEF_POST_2023, IRCC_TEF_ANCIEN, officialWritingRule, formatByKey, type ExamFormat, type NclcRow } from "../../src/lib/rr483/official";
import { TCF_CANADA, TEF_CANADA, type NclcTable } from "../../src/lib/french/nclc-tables";
import { EXAMS as RR423_EXAMS } from "../../src/lib/rr423/content";
import { RR423_KEYS } from "../../src/lib/rr423/bank";
import { clipOfLines } from "../../src/lib/rr423/clip-for-item";
import type { TestPayload } from "../../src/lib/rr423/content";

const ROOT = join(import.meta.dirname, "..", "..");
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");

// ───────── the official values, pinned from the specs file (never read from the code under test) ─────────
const SPEC_OBJECTIVE: Record<string, [string, number, number][]> = {
  "tcf-canada": [["CO", 39, 35], ["CE", 39, 60]],
  "tcf-irn": [["CO", 25, 20], ["CE", 25, 35]],
  "tcf-tp": [["CO", 29, 25], ["MSL", 18, 15], ["CE", 29, 45]],
  "tef-canada": [["CE", 40, 60], ["CO", 40, 40]],
  "tef-irn": [["CE", 20, 30], ["CO", 20, 20]],
  "delf-a1": [["CO", 4, 20], ["CE", 4, 30]], "delf-a2": [["CO", 4, 25], ["CE", 4, 30]],
  "delf-b1": [["CO", 3, 25], ["CE", 2, 45]], "delf-b2": [["CO", 2, 30], ["CE", 2, 60]],
  "dalf-c1": [["CO", 2, 40], ["CE", 1, 50]], "dalf-c2": [],
};
const SPEC_WRITING: Record<string, [number, [number, number | null][]]> = {
  "tcf-canada": [60, [[60, 120], [120, 150], [120, 180]]], "tcf-tp": [60, [[60, 120], [120, 150], [120, 180]]],
  "tcf-irn": [30, [[30, 60], [40, 90], [40, 90]]],
  "tef-canada": [60, [[80, null], [200, null]]], "tef-irn": [30, [[40, null], [100, null]]],
  "delf-a1": [30, [[40, null]]], "delf-a2": [45, [[60, null], [60, null]]], "delf-b1": [45, [[160, null]]], "delf-b2": [60, [[250, null]]],
  "dalf-c1": [150, [[220, 240], [250, null]]], "dalf-c2": [210, [[700, null]]],
};
/** [total seconds incl. prep (or the oral after prep for DELF/DALF), prep seconds or null = not stated] */
const SPEC_SPEAKING: Record<string, [number, number | null][]> = {
  "tcf-canada": [[120, 0], [330, 120], [270, 0]], "tcf-tp": [[120, 0], [330, 120], [270, 0]],
  "tcf-irn": [[180, 0], [210, 0], [210, 0]],
  "tef-canada": [[300, null], [600, null]], "tef-irn": [[300, null], [300, null]],
  "delf-a1": [[420, 600]], "delf-a2": [[480, 600]], "delf-b1": [[900, 600]], "delf-b2": [[1200, 1800]],
  "dalf-c1": [[1800, 3600]], "dalf-c2": [[1800, 3600]],
};
const SPEC_TCF: [number, [number, number], [number, number], [number, number], [number, number]][] = [
  [10, [549, 699], [16, 20], [549, 699], [16, 20]], [9, [524, 548], [14, 15], [523, 548], [14, 15]], [8, [499, 523], [12, 13], [503, 522], [12, 13]],
  [7, [453, 498], [10, 11], [458, 502], [10, 11]], [6, [406, 452], [7, 9], [398, 457], [7, 9]], [5, [375, 405], [6, 6], [369, 397], [6, 6]], [4, [342, 374], [4, 5], [331, 368], [4, 5]],
];
const SPEC_TEF: typeof SPEC_TCF = [
  [10, [546, 699], [558, 699], [546, 699], [556, 699]], [9, [503, 545], [512, 557], [503, 545], [518, 555]], [8, [462, 502], [472, 511], [462, 502], [494, 517]],
  [7, [434, 461], [428, 471], [434, 461], [456, 493]], [6, [393, 433], [379, 427], [393, 433], [422, 455]], [5, [352, 392], [330, 378], [352, 392], [387, 421]], [4, [306, 351], [268, 329], [306, 351], [328, 386]],
];
const SPEC_ANCIEN: typeof SPEC_TCF = [
  [10, [263, 300], [393, 450], [316, 360], [393, 450]], [9, [248, 262], [371, 392], [298, 315], [371, 392]], [8, [233, 247], [349, 370], [280, 297], [349, 370]],
  [7, [207, 232], [310, 348], [249, 279], [310, 348]], [6, [181, 206], [271, 309], [217, 248], [271, 309]], [5, [151, 180], [226, 270], [181, 216], [226, 270]], [4, [121, 150], [181, 225], [145, 180], [181, 225]],
];
const MOCKS_EXPECTED = { "TCF Canada": 3, "TEF Canada": 2 };
const EDGE_VOICES = new Set(["fr-CA-SylvieNeural", "fr-CA-JeanNeural", "fr-CA-AntoineNeural", "fr-CA-ThierryNeural", "fr-FR-DeniseNeural", "fr-FR-HenriNeural", "fr-FR-EloiseNeural", "fr-FR-RemyMultilingualNeural", "fr-FR-VivienneMultilingualNeural"]);

type Manifest = Record<string, { file: string; sha256: string; listen: { ok: boolean } }>;
interface World {
  rows: Rr483Row[];
  formats: ExamFormat[];
  tcf: NclcRow[]; tef: NclcRow[]; ancien: NclcRow[];
  engineTcf: NclcTable; engineTef: NclcTable;
  rr423Minutes: Record<string, { co: number; ce: number }>;
  manifest: Manifest;
  fileSha: (rel: string) => string | null;
  runner: string; nclcPage: string; scale: string; append: string;
  otherKeys: Set<string>;
}

function load(): World {
  const manifest = JSON.parse(readFileSync(join(ROOT, "src", "content", "rr483-audio", "manifest.json"), "utf8")) as Manifest;
  const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
  return {
    rows: allRows(), formats: FORMATS, tcf: IRCC_TCF, tef: IRCC_TEF_POST_2023, ancien: IRCC_TEF_ANCIEN, engineTcf: TCF_CANADA, engineTef: TEF_CANADA,
    rr423Minutes: Object.fromEntries(RR423_EXAMS.map((e) => [e.key, e.minutes])),
    manifest,
    fileSha: (rel) => { const f = join(ROOT, "public", ...rel.split("/")); return existsSync(f) ? sha(readFileSync(f)) : null; },
    runner: read("src/components/french/TestRunner.tsx"), nclcPage: read("src/app/nclc/page.tsx"), scale: read("src/lib/rr483/scale.ts"), append: read("scripts/seed/append.ts"),
    otherKeys: RR423_KEYS,
  };
}

const unchecked = new Set<string>();
const eqRange = (a: [number, number], b: [number, number]) => a[0] === b[0] && a[1] === b[1];
const norm = (s: string) => s.toLowerCase().replace(/[\u2019\u02bc]/g, "'").replace(/\s+/g, " ").trim();

function check(w: World): [string, string][] {
  const bad: [string, string][] = [];
  const B = (r: string, m: string) => bad.push([r, m]);
  const fmt = (k: string) => w.formats.find((f) => f.key === k);

  // C1 counts (every version) + C2 section times
  for (const [k, spec] of Object.entries(SPEC_OBJECTIVE)) {
    const f = fmt(k);
    if (!f) { B("C1", `${k}: no official format`); continue; }
    const got = f.objective.map((o) => [o.code, o.items, o.minutes] as [string, number, number]);
    if (JSON.stringify(got.map((g) => [g[0], g[1]])) !== JSON.stringify(spec.map((s) => [s[0], s[1]]))) B("C1", `${k}: objective counts ${JSON.stringify(got.map((g) => [g[0], g[1]]))}, specs ${JSON.stringify(spec.map((s) => [s[0], s[1]]))}`);
    if (JSON.stringify(got.map((g) => [g[0], g[2]])) !== JSON.stringify(spec.map((s) => [s[0], s[2]]))) B("C2", `${k}: section minutes ${JSON.stringify(got.map((g) => [g[0], g[2]]))}, specs ${JSON.stringify(spec.map((s) => [s[0], s[2]]))}`);
  }
  for (const k of ["tcf-canada", "tef-canada"]) {
    const s = Object.fromEntries(SPEC_OBJECTIVE[k].map(([c, , m]) => [c, m]));
    const r = w.rr423Minutes[k];
    if (!r || r.co !== s.CO || r.ce !== s.CE) B("C2", `${k}: the test runner's module minutes ${JSON.stringify(r)} ≠ specs CO ${s.CO} / CE ${s.CE}`);
  }
  const perExam: Record<string, number> = {};
  for (const m of PACK.mocks) perExam[m.exam] = (perExam[m.exam] ?? 0) + 1;
  for (const [e, n] of Object.entries(MOCKS_EXPECTED)) if (perExam[e] !== n) B("C1", `${e}: ${perExam[e] ?? 0} mocks in the pack, expected ${n}`);
  for (const r of w.rows) {
    const key = r.examFamily === "TCF" ? "tcf-canada" : "tef-canada";
    const spec = Object.fromEntries(SPEC_OBJECTIVE[key].map(([c, n, m]) => [c, { n, m }]));
    if (r.skill === "COMPREHENSION_ORALE" || r.skill === "COMPREHENSION_ECRITE") {
      const code = r.skill === "COMPREHENSION_ORALE" ? "CO" : "CE";
      const n = (r.payload as TestPayload).teile.reduce((a, t) => a + t.items.length, 0);
      if (n !== spec[code].n) B("C1", `${r.id}: ${n} items, the specs say ${spec[code].n}`);
      if (r.timeLimitSeconds !== spec[code].m * 60) B("C2", `${r.id}: ${r.timeLimitSeconds} s, the specs say ${spec[code].m} min`);
    }
  }

  // C2 speaking timers (every version) + the mock EO rows
  for (const [k, spec] of Object.entries(SPEC_SPEAKING)) {
    const f = fmt(k);
    if (!f) continue;
    const got = f.speaking.tasks.map((t) => [t.totalSeconds, t.prepSeconds]);
    if (JSON.stringify(got) !== JSON.stringify(spec)) B("C2", `${k}: speaking timers ${JSON.stringify(got)}, specs ${JSON.stringify(spec)}`);
  }
  for (const r of w.rows.filter((x) => x.skill === "EXPRESSION_ORALE")) {
    const p = r.payload as { task: string; totalSeconds: number; prepSeconds: number | null; speakSeconds: number };
    const key = r.examFamily === "TCF" ? "tcf-canada" : "tef-canada";
    const i = fmt(key)!.speaking.tasks.findIndex((t) => t.label === p.task);
    const s = SPEC_SPEAKING[key][i];
    if (!s) { B("C2", `${r.id}: task ${p.task} is not an official ${key} task`); continue; }
    if (p.totalSeconds !== s[0] || p.prepSeconds !== s[1] || p.speakSeconds !== s[0] - (s[1] ?? 0)) B("C2", `${r.id}: timers total ${p.totalSeconds} / prep ${p.prepSeconds} / speak ${p.speakSeconds}, specs ${s[0]} / ${s[1]} / ${s[0] - (s[1] ?? 0)}`);
  }

  // C3 word limits
  for (const [k, [mins, tasks]] of Object.entries(SPEC_WRITING)) {
    const f = fmt(k);
    if (!f) continue;
    const got = f.writing.tasks.map((t) => [t.min, t.max]);
    if (JSON.stringify(got) !== JSON.stringify(tasks)) B("C3", `${k}: word limits ${JSON.stringify(got)}, specs ${JSON.stringify(tasks)}`);
    if (f.writing.minutes !== mins) B("C2", `${k}: writing ${f.writing.minutes} min, specs ${mins}`);
  }
  for (const r of w.rows.filter((x) => x.skill === "EXPRESSION_ECRITE")) {
    const p = r.payload as { task: string; wordMin: number; wordMax: number | null };
    const key = r.examFamily === "TCF" ? "tcf-canada" : "tef-canada";
    const i = fmt(key)!.writing.tasks.findIndex((t) => t.label === p.task);
    const s = SPEC_WRITING[key][1][i];
    if (!s || p.wordMin !== s[0] || p.wordMax !== s[1]) B("C3", `${r.id}: ${p.task} ${p.wordMin}–${p.wordMax}, specs ${s ? `${s[0]}–${s[1]}` : "no such task"}`);
    const rule = officialWritingRule(key, p);
    if (!rule || rule.min !== p.wordMin || rule.max !== p.wordMax) B("C3", `${r.id}: the word counter does not resolve it to the official rule`);
  }

  // C4 keys and evidence
  for (const r of w.rows.filter((x) => x.taskType === "MCQ")) {
    const p = r.payload as TestPayload;
    const docs = p.teile.flatMap((t) => t.texts);
    for (const it of p.teile.flatMap((t) => t.items)) {
      const ids = (it.options ?? []).map((o) => o.id);
      if (ids.length !== 4 || ids.join("") !== "abcd") B("C4", `${r.id} ${it.id}: options ${ids.join("")}, expected abcd`);
      if (!ids.includes(it.answer)) B("C4", `${r.id} ${it.id}: key "${it.answer}" is not an option`);
      if (new Set((it.options ?? []).map((o) => norm(o.text))).size !== ids.length) B("C4", `${r.id} ${it.id}: two options say the same`);
      if (!it.why?.trim()) B("C4", `${r.id} ${it.id}: no explanation`);
      const doc = docs[it.text];
      if (!doc) { B("C4", `${r.id} ${it.id}: no document`); continue; }
      const body = norm(doc.body.replace(/^[A-Z]+ : /gm, ""));
      for (const q of it.why.matchAll(/«\s*([^»]+?)\s*»/g)) {
        // an editor's cut ([…]) or insertion ([son]) splits the quote: every piece must be in the document
        const pieces = norm(q[1]).split(/\[[^\]]*\]|…|\.\.\./).map((x) => x.trim().replace(/^[,;:.]+|[,;:.]+$/g, "").trim()).filter((x) => x.length >= 4);
        const missing = pieces.find((x) => !body.includes(x));
        if (missing) B("C4", `${r.id} ${it.id}: evidence «${missing.slice(0, 40)}» is not in its document`);
      }
    }
  }

  // C5 audio
  unchecked.clear();
  const clipOk = (lines: { voice: string; text: string }[], who: string) => {
    for (const l of lines) if (!EDGE_VOICES.has(l.voice)) B("C5", `${who}: voice ${l.voice} is not a confirmed free Edge voice`);
    const c = clipOfLines(lines);
    const e = w.manifest[c.id];
    if (!e) return B("C5", `${who}: no clip ${c.id} in the manifest`);
    if (!e.listen.ok) unchecked.add(c.id);
    const s = w.fileSha(e.file);
    if (s === null) B("C5", `${who}: ${e.file} is missing`);
    else if (s !== e.sha256) B("C5", `${who}: ${e.file} changed after the listen check`);
  };
  for (const r of w.rows) {
    if (r.skill === "COMPREHENSION_ORALE") (r.payload as TestPayload).teile[0].texts.forEach((x, i) => (x.lines?.length ? clipOk(x.lines, `${r.id} doc ${i + 1}`) : B("C5", `${r.id} doc ${i + 1}: no voice lines`)));
    if (r.skill === "EXPRESSION_ORALE") clipOk((r.payload as { examinerLines: { voice: string; text: string }[] }).examinerLines, `${r.id} examiner`);
  }

  // C6 NCLC
  const same = (rows: NclcRow[], spec: typeof SPEC_TCF, name: string) => {
    if (rows.length !== spec.length) B("C6", `${name}: ${rows.length} rows, specs ${spec.length}`);
    spec.forEach(([n, ce, ee, co, eo], i) => {
      const r = rows[i];
      if (!r || r.nclc !== n || !eqRange(r.ce, ce) || !eqRange(r.ee, ee) || !eqRange(r.co, co) || !eqRange(r.eo, eo)) B("C6", `${name} NCLC ${n}: ${JSON.stringify(r)} ≠ specs CE ${ce} EE ${ee} CO ${co} EO ${eo}`);
    });
  };
  same(w.tcf, SPEC_TCF, "TCF chart");
  same(w.tef, SPEC_TEF, "TEF post-2023 chart");
  same(w.ancien, SPEC_ANCIEN, "TEF ancien-score chart");
  const engine = (t: NclcTable, spec: typeof SPEC_TCF, name: string) => {
    const map = { reading: 1, writing: 2, listening: 3, speaking: 4 } as const;
    for (const [skill, col] of Object.entries(map) as [keyof typeof map, 1 | 2 | 3 | 4][]) {
      spec.forEach((row) => {
        const b = t.skills[skill].find((x) => x.nclc === row[0]);
        const s = row[col] as [number, number];
        if (!b || b.min !== s[0] || b.max !== s[1]) B("C6", `${name} engine ${skill} NCLC ${row[0]}: ${b ? `${b.min}–${b.max}` : "missing"} ≠ specs ${s[0]}–${s[1]}`);
      });
    }
  };
  engine(w.engineTcf, SPEC_TCF, "TCF");
  engine(w.engineTef, SPEC_TEF, "TEF");

  // C7 duplicates
  const ids = new Set<string>(), titles = new Set<string>(), docsSeen = new Map<string, string>();
  for (const r of w.rows) {
    if (ids.has(r.id)) B("C7", `duplicate id ${r.id}`);
    ids.add(r.id);
    const k = `${r.level}|${r.skill}|${r.title}`;
    if (titles.has(k)) B("C7", `duplicate title ${r.title}`);
    titles.add(k);
    if (w.otherKeys.has(k)) B("C7", `${r.id}: its title is already a bank key`);
    if (r.taskType !== "MCQ") continue;
    const p = r.payload as TestPayload;
    p.teile[0].texts.forEach((x, i) => {
      const n = norm(x.body);
      const prev = docsSeen.get(n);
      if (prev) B("C7", `${r.id} doc ${i + 1}: same text as ${prev}`);
      docsSeen.set(n, `${r.id} doc ${i + 1}`);
    });
    const qs = new Set<string>();
    for (const it of p.teile[0].items) {
      const q = norm(`${it.text}|${it.stem}|${(it.options ?? []).map((o) => o.text).join("|")}`);
      if (qs.has(q)) B("C7", `${r.id} ${it.id}: duplicate question`);
      qs.add(q);
    }
  }

  // C8 honesty
  const tef = w.formats.find((f) => f.key === "tef-canada");
  if (!tef || tef.plays !== null) B("C8", "TEF Canada's CO play count must stay unconfirmed (plays: null)");
  if (tef && tef.speaking.tasks.some((t) => t.prepSeconds !== null)) B("C8", "TEF Canada EO preparation time is not stated by CCI: it must stay null");
  if (!/official play count for this exam is not confirmed/.test(w.runner)) B("C8", "the test runner no longer says the play count is unconfirmed");
  if (!/TEF_2019_2023_UNCONFIRMED/.test(w.nclcPage) || /IRCC_TEF_2019|2019_2023\s*:/.test(w.nclcPage)) B("C8", "the NCLC page must show the 2019–2023 TEF chart as unconfirmed, with no values");
  if (!/NCLC_ESTIMATE_LABEL/.test(w.scale)) B("C8", "a mock's scale score is no longer labelled an estimate");
  if (/allRows|rowsFor|FRENCH_mocks_pack/.test(w.append) || !/RR483_KEYS\.has\(key\(r\)\)/.test(w.append)) B("C8", "the deploy seed (append.ts) must keep the RR-483 rows and never write them: they are the owner's create-only insert");
  return bad;
}

// ───────── RED proof: each fault must turn the gate RED by its own rule ─────────
type Fault = { rule: string; name: string; apply: (w: World) => World };
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const FAULTS: Fault[] = [
  { rule: "C1", name: "a TCF CO section loses an item", apply: (w) => { const rows = clone(w.rows); (rows.find((r) => r.id.endsWith("tcfc-m01-co"))!.payload as TestPayload).teile[0].items.pop(); return { ...w, rows }; } },
  { rule: "C1", name: "TCF IRN CE says 20 items", apply: (w) => { const f = clone(w.formats); f.find((x) => x.key === "tcf-irn")!.objective[1].items = 20; return { ...w, formats: f }; } },
  { rule: "C2", name: "TEF CO section timed 60 min", apply: (w) => { const rows = clone(w.rows); rows.find((r) => r.id.endsWith("tefc-m01-co"))!.timeLimitSeconds = 3600; return { ...w, rows }; } },
  { rule: "C2", name: "TCF T2 prep 60 s", apply: (w) => { const f = clone(w.formats); f.find((x) => x.key === "tcf-canada")!.speaking.tasks[1].prepSeconds = 60; return { ...w, formats: f }; } },
  { rule: "C3", name: "TEF Section A gets a 120-word maximum", apply: (w) => { const f = clone(w.formats); f.find((x) => x.key === "tef-canada")!.writing.tasks[0].max = 120; return { ...w, formats: f }; } },
  { rule: "C3", name: "a TCF EE row says 50–120", apply: (w) => { const rows = clone(w.rows); (rows.find((r) => r.id.endsWith("tcfc-m02-ee-t1"))!.payload as { wordMin: number }).wordMin = 50; return { ...w, rows }; } },
  { rule: "C4", name: "a key points at no option", apply: (w) => { const rows = clone(w.rows); (rows.find((r) => r.id.endsWith("tcfc-m01-ce"))!.payload as TestPayload).teile[0].items[3].answer = "e"; return { ...w, rows }; } },
  { rule: "C4", name: "an explanation quotes words not in its document", apply: (w) => { const rows = clone(w.rows); (rows.find((r) => r.id.endsWith("tefc-m02-ce"))!.payload as TestPayload).teile[0].items[5].why = "Le texte dit : « une phrase inventée qui n'existe nulle part »."; return { ...w, rows }; } },
  { rule: "C5", name: "a clip is missing from the manifest", apply: (w) => { const m = clone(w.manifest); const first = (w.rows.find((r) => r.skill === "COMPREHENSION_ORALE")!.payload as TestPayload).teile[0].texts[0]; delete m[clipOfLines(first.lines!).id]; return { ...w, manifest: m }; } },
  { rule: "C5", name: "an audio file changed after its check", apply: (w) => ({ ...w, fileSha: (rel) => (rel === Object.values(w.manifest)[0]?.file ? "0".repeat(64) : w.fileSha(rel)) }) },
  { rule: "C6", name: "TCF CO NCLC 8 starts at 499 (the CE value)", apply: (w) => { const t = clone(w.tcf); t[2].co = [499, 522]; return { ...w, tcf: t }; } },
  { rule: "C6", name: "the TEF engine's speaking NCLC 7 starts at 455", apply: (w) => { const e = clone(w.engineTef); e.skills.speaking.find((b) => b.nclc === 7)!.min = 455; return { ...w, engineTef: e }; } },
  { rule: "C7", name: "two CE documents with the same text", apply: (w) => { const rows = clone(w.rows); const p = rows.find((r) => r.id.endsWith("tcfc-m03-ce"))!.payload as TestPayload; p.teile[0].texts[7].body = p.teile[0].texts[6].body; return { ...w, rows }; } },
  { rule: "C7", name: "a mock title equal to an RR-423 test", apply: (w) => { const rows = clone(w.rows); const r = rows.find((x) => x.id.endsWith("tcfc-m01-co"))!; return { ...w, rows, otherKeys: new Set([...w.otherKeys, `${r.level}|${r.skill}|${r.title}`]) }; } },
  { rule: "C8", name: "TEF CO claims it is played once", apply: (w) => { const f = clone(w.formats); f.find((x) => x.key === "tef-canada")!.plays = 1; return { ...w, formats: f }; } },
  { rule: "C8", name: "the deploy seed writes the mock rows", apply: (w) => ({ ...w, append: w.append + "\nconst X = allRows();" }) },
  { rule: "C8", name: "the runner drops the unconfirmed line", apply: (w) => ({ ...w, runner: w.runner.replace(/official play count for this exam is not confirmed/g, "") }) },
];

const w = load();
const arg = process.argv.find((a) => a.startsWith("--red="));
if (arg) {
  let ok = true;
  if (check(w).length) { console.log("RED proof needs a GREEN baseline first:"); for (const [r, m] of check(w)) console.log(`  ${r} ${m}`); process.exit(1); }
  for (const f of FAULTS) {
    const got = check(f.apply(w));
    const own = got.filter(([r]) => r === f.rule);
    const pass = own.length > 0;
    ok &&= pass;
    console.log(`${pass ? "RED as expected" : "NOT RED       "} ${f.rule} · ${f.name}${own[0] ? ` → ${own[0][1]}` : got.length ? ` (red by other rule: ${got[0][0]} ${got[0][1]})` : ""}`);
  }
  console.log(ok ? `RR-483 RED proof: all ${FAULTS.length} injected faults turned the gate RED by their own rule.` : "RR-483 RED proof FAILED: a fault did not turn the gate RED.");
  process.exit(ok ? 0 : 1);
}
const bad = check(w);
const items = w.rows.filter((r) => r.taskType === "MCQ").reduce((n, r) => n + (r.payload as TestPayload).teile[0].items.length, 0);
if (bad.length) {
  console.error(`✗ RR-483 gate RED (${bad.length}):`);
  for (const [r, m] of bad.slice(0, 60)) console.error(`  ${r} ${m}`);
  process.exit(1);
}
console.log(`✓ RR-483 gate GREEN: ${FORMATS.length} official formats, ${w.rows.length} mock rows (${items} MCQ items), NCLC TCF + TEF + ancien = specs, engine tables = specs, ${Object.keys(w.manifest).length} clips present and unchanged, ${Object.keys(w.manifest).length - unchecked.size} listen-checked OK` + (unchecked.size ? ` · ${unchecked.size} without a passed listen check: never served, their CO rows are written INACTIVE` : "") + ".");
void formatByKey;

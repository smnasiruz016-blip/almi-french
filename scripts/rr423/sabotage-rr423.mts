// RR-423 · SABOTAGE: every RR-423 gate must turn RED on a planted fault and GREEN again after the restore. Each fault is planted in
// the REAL file production consumes; the build's own gate (scripts/rr423/rr423-gate.mts, the `gate:rr423` step of the build) runs as
// a hidden child process; the file is then restored from its byte backup (sha256 checked) and the gate must be GREEN again.
// Run it only when nothing else is using these files (no render, no transcription, no commit).
//   npx tsx scripts/rr423/sabotage-rr423.mts
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { judgeClip } from "../../src/lib/rr423/listen-check";
import { spokenText } from "../../src/lib/rr423/audio";
import { audioJobs } from "./jobs";

const ROOT = process.cwd();
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const P = (...p: string[]) => join(ROOT, ...p);
function gate(): { code: number; out: string } {
  const r = spawnSync(process.execPath, [P("node_modules", "tsx", "dist", "cli.mjs"), P("scripts", "rr423", "rr423-gate.mts")], { cwd: ROOT, windowsHide: true, encoding: "utf8", shell: false });
  return { code: r.status ?? 1, out: `${r.stdout}\n${r.stderr}` };
}
let ok = 0, bad = 0;
const lines: string[] = [];
const log = (l: string) => { console.log(l); lines.push(l); };
function plant(name: string, file: string, change: (s: Buffer) => Buffer, expect: RegExp) {
  const before = readFileSync(file);
  const h = sha(before);
  let red = false, msg = "";
  try {
    const after = change(before);
    if (sha(after) === h) throw new Error(`the fault did not change ${file}`);
    writeFileSync(file, after);
    const g = gate();
    red = g.code !== 0 && expect.test(g.out);
    msg = (g.out.split("\n").find((l) => expect.test(l)) ?? g.out.split("\n").find((l) => /FAIL/.test(l)) ?? "").trim();
  } finally {
    writeFileSync(file, before);
  }
  const restored = sha(readFileSync(file)) === h;
  const green = restored && gate().code === 0;
  const pass = red && green;
  pass ? ok++ : bad++;
  log(`  ${pass ? "PASS" : "FAIL"}  ${name}: planted → ${red ? "RED" : "still GREEN (blind!)"}; restored (sha256 ${restored ? "same" : "DIFFERENT"}) → ${green ? "GREEN" : "still RED"} · ${msg.slice(0, 170)}`);
}
const swap = (from: string, to: string) => (b: Buffer) => { const s = b.toString("utf8"); if (!s.includes(from)) throw new Error(`not found: ${from.slice(0, 60)}`); return Buffer.from(s.replace(from, to)); };
type C = { exams: { name: string; tests: { modules: Record<string, { teile: { items: { answer: string; why: string }[] }[] }> }[] }[] };
const json = (f: (c: C) => void) => (b: Buffer) => { const c = JSON.parse(b.toString("utf8")) as C; f(c); return Buffer.from(JSON.stringify(c)); };
const exam = (c: C, name: string) => c.exams.find((e) => e.name === name)!;
const CONTENT_FILE = P("src", "content", "rr423", "almifrench_content_v1.json");

const base = gate();
log(`baseline gate: exit ${base.code}`);
if (base.code !== 0) { console.log(base.out); process.exit(1); }

plant("a test with one item missing in one part (DELF B1 Test 1, Compréhension écrite part 1)", CONTENT_FILE, json((c) => { exam(c, "DELF B1").tests[0].modules.ce.teile[0].items.pop(); }), /delf-b1 T1 ce: shape 15\/7\/7 differs from the official 16\/7\/7/);
plant("an MC item with two keys (TCF Canada Test 2 CO, item 4: key 'a,b')", CONTENT_FILE, json((c) => { exam(c, "TCF Canada").tests[1].modules.co.teile[0].items[3].answer = "a,b"; }), /tcf-canada T2 co part 1 t1-4: MC key "a,b" is not exactly one of the options/);
plant("a matching answer outside its letters (DELF A2 Test 3 CE part 1, item 2: 'z')", CONTENT_FILE, json((c) => { exam(c, "DELF A2").tests[2].modules.ce.teile[0].items[1].answer = "z"; }), /delf-a2 T3 ce part 1 t1-2: matching key "z" is not in the part's letters/);
plant("a missing why (DALF C1 Test 4 CE, item 1)", CONTENT_FILE, json((c) => { exam(c, "DALF C1").tests[3].modules.ce.teile[0].items[0].why = ""; }), /dalf-c1 T4 ce part 1 t1-1: no why/);
plant("a key leaked into the client payload (sanitizeTest keeps `answer`)", P("src", "lib", "rr423", "test.ts"),
  swap("if (i.options) ci.options = i.options;", "if (i.options) ci.options = i.options;\n          (ci as Record<string, unknown>).answer = i.answer;"), /a key \("answer"\) is in the client payload/);
plant("an input md5 changed (one byte added to the pack .md copy)", P("src", "content", "rr423", "AlmiFrench_Pack_v1.md"), (b) => Buffer.concat([b, Buffer.from("\n")]), /AlmiFrench_Pack_v1\.md: md5 [0-9a-f]{32}, pinned 495eba169d2b3a3b32d6ba8edf0d9e1e/);
{
  const jobs = audioJobs();
  const a = jobs.find((j) => j.key === "tcf-canada-t1-co-teil1-text1")!, b = jobs.find((j) => j.key === "tcf-canada-t1-co-teil1-text2")!;
  plant(`a clip rendered from a different script (${a.key} replaced by the clip of ${b.key})`, a.file, () => readFileSync(b.file), /tcf-canada-t1-co-teil1-text1: the clip file is not the one that was listen-checked/);
  const tr = JSON.parse(readFileSync(P("scripts", "rr423", "transcripts.json"), "utf8")).clips as Record<string, string>;
  const j = judgeClip(spokenText(a.clip.lines), tr[b.clip.id]), own = judgeClip(spokenText(a.clip.lines), tr[a.clip.id]);
  const pass = !j.ok && own.ok;
  pass ? ok++ : bad++;
  log(`  ${pass ? "PASS" : "FAIL"}  listen check on a clip of a different script: the transcript of ${b.key} against the script of ${a.key} → recall ${j.recall}, gap ${j.longestGap} (${j.ok ? "passes: blind!" : "RED"}); its own clip → recall ${own.recall} (${own.ok ? "GREEN" : "RED"})`);
}
plant("a paid TTS call on the learner path (the audio route calls OpenAI /v1/audio/speech)", P("src", "app", "api", "french", "audio", "[itemId]", "route.ts"),
  swap("const q = new URL(req.url).searchParams;", 'void fetch("https://api.openai.com/v1/audio/speech", { method: "POST" });\n  const q = new URL(req.url).searchParams;'), /calls the paid OpenAI speech \(TTS\) endpoint/);
plant('"score officiel" on a page (the whole-tests page)', P("src", "app", "(app)", "practice", "tests", "page.tsx"),
  swap('<h1 className="font-display text-3xl font-bold text-almi-ink">Whole practice tests</h1>', '<h1 className="font-display text-3xl font-bold text-almi-ink">Whole practice tests</h1>\n        <p>Votre score officiel en direct.</p>'), /practice\/tests\/page\.tsx: "score officiel"/);
plant('"your official NCLC" on a page (the test runner)', P("src", "components", "french", "TestRunner.tsx"),
  swap("Answer review · {review.correct}/{review.total} correct", "Answer review · your official NCLC · {review.correct}/{review.total} correct"), /TestRunner\.tsx: "official NCLC"/);
plant("a trademark line removed (TEF / Le français des affaires)", P("src", "lib", "rr423", "labels.ts"), swap(" TEF is a test of Le français des affaires (CCI Paris Île-de-France).", ""), /labels\.ts lost the line "TEF is a test of Le français des affaires/);
plant("a model answer on a pack page before submit (the page renders u.model)", P("src", "app", "(app)", "practice", "packs", "[exam]", "[unit]", "page.tsx"),
  swap("<PackMarkdown blocks={u.task} />", "<PackMarkdown blocks={u.model} />"), /the pack page shows more than the task before submit/);
plant("the build's reconcile no longer keeps the owner's 70 rows (append.ts back to FACTORY_KEYS only)", P("scripts", "seed", "append.ts"),
  swap("new Set([...FACTORY_KEYS, ...RR423_KEYS]),", "FACTORY_KEYS,"), /append\.ts's reconcile would DEACTIVATE the owner's RR-423 rows/);

const after = gate();
log(`after all restores: gate exit ${after.code}`);
log(`sabotage: ${ok} PASS, ${bad} FAIL`);
writeFileSync(P("scripts", "rr423", "sabotage-result.txt"), lines.join("\n") + "\n");
process.exit(bad || after.code ? 1 : 0);

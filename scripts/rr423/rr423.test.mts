// RR-423 · unit tests (no database, no network): `npm run gate:rr423:proof`.
//   shapes · every answer kind · scoring (known-right, known-wrong, boundary, malformed) · keys server-side · review · packs ·
//   listen-check judge (French numbers) · voices (fr-CA / fr-FR, one per speaker) · append.ts keeps and counts the RR-423 rows ·
//   the owner write's plan (fresh, equal, drifted, twin, failed clip) · every RR-423 gate PASSES.
import assert from "node:assert/strict";
import { allTests, buildTest, EXAMS, rawExam, type ExamKey, type ModuleKey } from "../../src/lib/rr423/content";
import { problemsOf } from "../../src/lib/rr423/validate";
import { reviewTest, sanitizeTest, scoreTest, SCORE_LABEL } from "../../src/lib/rr423/test";
import { allPackUnits } from "../../src/lib/rr423/packs";
import { frNumber, judgeClip, listenWords } from "../../src/lib/rr423/listen-check";
import { clipForLive, clipForScript, VOICES } from "../../src/lib/rr423/audio";
import { decide, targetRows, type LiveRow } from "../../src/lib/rr423/plan";
import { RR423_KEYS } from "../../src/lib/rr423/bank";
import { keptKeys, expectedCells } from "../../src/lib/factory/build-seed";
import { FACTORY_KEYS } from "../../src/lib/factory/bank";
import { GATES } from "./gates";

let pass = 0, fail = 0;
const t = (name: string, f: () => void | Promise<void>) => Promise.resolve().then(f).then(() => { pass++; console.log(`  PASS  ${name}`); }, (e) => { fail++; console.log(`  FAIL  ${name}\n        ${String((e as Error).message).split("\n").slice(0, 6).join("\n        ")}`); });
const ex = (k: ExamKey) => EXAMS.find((e) => e.key === k)!;
const mt = (k: ExamKey, m: ModuleKey, n = 1) => buildTest(ex(k), m, rawExam(ex(k).name)!.tests[n - 1]);
const key = (p: ReturnType<typeof mt>) => Object.fromEntries(p.teile.flatMap((x) => x.items.map((i) => [i.id, i.answer])));
const wrong = (p: ReturnType<typeof mt>) => Object.fromEntries(p.teile.flatMap((x) => x.items.map((i) => [i.id, i.kind === "MC" ? i.options!.find((o) => o.id !== i.answer)!.id : x.letters.find((l) => l !== i.answer)!])));
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

await t("every one of the 70 shipped test modules has its official shape (items per part)", () => {
  const all = allTests();
  assert.equal(all.length, 70);
  for (const r of all) { const p = buildTest(r.exam, r.module, r.test); assert.deepEqual(p.teile.map((x) => x.items.length), r.exam.shape[r.module], `${r.exam.key} T${r.test.n} ${r.module}`); assert.deepEqual(problemsOf(p), []); }
  assert.equal(all.reduce((n, r) => n + buildTest(r.exam, r.module, r.test).teile.reduce((m, x) => m + x.items.length, 0), 0), 1795);
});
await t("shape: one item missing in one part fails; parts out of order fail", () => {
  const p = clone(mt("delf-b1", "ce")); p.teile[0].items.pop(); assert.match(problemsOf(p).join(), /shape 15\/7\/7 differs from the official 16\/7\/7/);
  const q = clone(mt("delf-a1", "co")); [q.teile[0], q.teile[1]] = [q.teile[1], q.teile[0]]; assert.ok(problemsOf(q).some((x) => /out of order/.test(x)));
});
await t("kind MC2 = DELF B1 CE part 1 (Oui/Non); MC3 = DELF/DALF; MC4 = TCF and TEF Canada", () => {
  assert.ok(mt("delf-b1", "ce").teile[0].items.every((i) => i.options!.length === 2));
  assert.ok(mt("delf-b2", "co").teile[0].items.every((i) => i.options!.length === 3));
  for (const k of ["tcf-canada", "tef-canada"] as ExamKey[]) for (const m of ["co", "ce"] as ModuleKey[]) assert.ok(mt(k, m).teile[0].items.every((i) => i.options!.length === 4), `${k} ${m}`);
});
await t("kind matching: letters from ads (DELF A1/A2 CO), people (DELF A2 CE part 1: a–h) and opinions (DELF B2 CE part 3: a–c)", () => {
  assert.deepEqual(mt("delf-a1", "co").teile[3].letters, [..."abcdef"]);
  assert.deepEqual(mt("delf-a2", "ce").teile[0].letters, [..."abcdefgh"]);
  assert.deepEqual(mt("delf-b2", "ce").teile[2].letters, ["a", "b", "c"]);
});
await t("key: an MC item with two keys fails; a matching answer outside its letters fails; a missing why fails", () => {
  const p = clone(mt("tcf-canada", "co")); p.teile[0].items[3].answer = "a,b"; assert.ok(problemsOf(p).some((x) => /not exactly one of the options/.test(x)));
  const q = clone(mt("delf-a2", "ce")); q.teile[0].items[0].answer = "z"; assert.ok(problemsOf(q).some((x) => /not in the part's letters/.test(x)));
  const r = clone(mt("dalf-c1", "ce")); r.teile[0].items[0].why = ""; assert.ok(problemsOf(r).some((x) => /no why/.test(x)));
});
await t("scoring: known-right = max; known-wrong = 0 (every exam, both modules)", () => {
  for (const e of EXAMS) for (const m of ["co", "ce"] as ModuleKey[]) {
    const p = mt(e.key, m, 2);
    const max = e.shape[m].reduce((a, b) => a + b, 0);
    const s = scoreTest(p, { answers: key(p) });
    assert.deepEqual([s.pointsEarned, s.pointsMax], [max, max], `${e.key} ${m}`);
    assert.equal(scoreTest(p, { answers: wrong(p) }).pointsEarned, 0, `${e.key} ${m}`);
  }
});
await t("scoring: boundary — all but one right = max−1; one right = 1; empty = 0", () => {
  const p = mt("tef-canada", "co");
  const k = key(p), ids = Object.keys(k);
  assert.equal(scoreTest(p, { answers: { ...k, [ids[0]]: "" } }).pointsEarned, 39);
  assert.equal(scoreTest(p, { answers: { [ids[5]]: k[ids[5]] } }).pointsEarned, 1);
  assert.equal(scoreTest(p, { answers: {} }).pointsEarned, 0);
  assert.equal(scoreTest(p, { answers: { [ids[0]]: k[ids[0]].toUpperCase() } }).pointsEarned, 0, "letters are exact");
});
await t("scoring: malformed input is refused (nothing scored)", () => {
  const p = mt("delf-a2", "ce");
  for (const bad of [null, "x", { answers: "a" }, { answers: { "t1-1": ["a"] } }, { answers: { "t1-1": 3 } }, { answers: { "t1-1": "a".repeat(40) } }, { answers: {}, extra: 1 }]) assert.throws(() => scoreTest(p, bad), JSON.stringify(bad));
});
await t("keys server-side: the client copy has no key, no why, no CO script; CE keeps its texts", () => {
  const co = JSON.stringify(sanitizeTest(mt("tcf-canada", "co"))), ce = sanitizeTest(mt("dalf-c1", "ce"));
  assert.ok(!/"answer"|"why"|"body"/.test(co));
  assert.ok(!/"answer"|"why"/.test(JSON.stringify(ce)));
  assert.ok(ce.teile[0].texts[0].body!.length > 200);
});
await t("after submit: the review gives the learner's answer, the right answer and the why; the label is honest", () => {
  const p = mt("delf-a1", "ce");
  const first = p.teile[0].items[0];
  const r = reviewTest(p, { answers: { [first.id]: first.answer } });
  assert.equal(r.total, 20); assert.equal(r.correct, 1);
  assert.ok(r.teile[0].rows[0].ok); assert.equal(r.teile[0].rows[0].why, first.why);
  assert.equal(r.teile[1].rows[0].your, "—");
  assert.equal(SCORE_LABEL, "AlmiFrench practice estimate, not an official score");
});
await t("packs: 121 units; every unit has a model view; the C2 recordings are 2", () => {
  const all = allPackUnits();
  assert.equal(all.length, 121);
  assert.ok(all.every((u) => u.model.length > 0));
  assert.equal(all.filter((u) => u.kind === "recording").length, 2);
});
await t("listen check: French numbers count as words; a different script fails", () => {
  assert.equal(frNumber(71), "soixante et onze"); assert.equal(frNumber(80), "quatre vingts"); assert.equal(frNumber(97), "quatre vingt dix-sept"); assert.equal(frNumber(200), "deux cents"); assert.equal(frNumber(1350), "mille trois cent cinquante");
  assert.deepEqual(listenWords("06 22"), ["zéro", "six", "vingt", "deux"]);
  assert.ok(judgeClip("Le train partira à dix heures douze.", "Le train partira à 10 h 12.").ok);
  assert.ok(!judgeClip("Le train partira avec vingt minutes de retard, voie huit.", "Il fait beau aujourd'hui sur toute la région.").ok);
});
await t("voices: fr-CA for TCF/TEF, fr-FR for DELF/DALF; every speaker of a dialogue has its own voice; labels and headers handled", () => {
  const two = clipForScript("FEMME : Bonjour.\nHOMME : Bonsoir.", "", "fr-CA", "k");
  assert.ok(two.lines.every((l) => l.voice.startsWith("fr-CA-"))); assert.notEqual(two.lines[0].voice, two.lines[1].voice);
  assert.deepEqual(two.lines.map((l) => l.text), ["Bonjour.", "Bonsoir."]);
  const d = clipForScript("DIALOGUE 1 — HOMME: Pardon madame, la poste ? FEMME: Non, à droite.\nDIALOGUE 2 — FEMME: Un café. FEMME: Voilà.", "", "fr-FR", "k2");
  assert.deepEqual(d.lines.map((l) => l.text), ["DIALOGUE 1", "Pardon madame, la poste ?", "Non, à droite.", "DIALOGUE 2", "Un café.", "Voilà."]);
  assert.ok(d.lines.every((l) => l.voice.startsWith("fr-FR-")));
  assert.notEqual(d.lines[1].voice, d.lines[2].voice); assert.notEqual(d.lines[0].voice, d.lines[1].voice); assert.notEqual(d.lines[0].voice, d.lines[2].voice);
  const live = clipForLive("Secrétaire : Bonjour. Patient : Merci.", [{ role: "Secrétaire", voice: "shimmer" }, { role: "Patient", voice: "echo" }], "x");
  assert.deepEqual(live.lines.map((l) => l.text), ["Bonjour.", "Merci."]);
  assert.ok((VOICES["fr-FR"].F as string[]).includes(live.lines[0].voice) && (VOICES["fr-FR"].M as string[]).includes(live.lines[1].voice));
});
await t("append.ts: once the owner has written them, reconcile KEEPS the 70 rows and verify COUNTS them; before, nothing changes", () => {
  assert.equal(RR423_KEYS.size, 70);
  const kept = keptKeys([], new Set([...FACTORY_KEYS, ...RR423_KEYS]));
  for (const k of RR423_KEYS) assert.ok(kept.has(k), k);
  assert.deepEqual(expectedCells([{ level: "B2", skill: "COMPREHENSION_ORALE" }], []), { "B2.COMPREHENSION_ORALE": 1 });
  assert.deepEqual(expectedCells([{ level: "B2", skill: "COMPREHENSION_ORALE" }], [{ level: "B2", skill: "COMPREHENSION_ORALE" }]), { "B2.COMPREHENSION_ORALE": 2 });
});
await t("owner write plan: fresh → 70 creates; equal → already; drifted → BLOCKED; a twin title → BLOCKED; a failed clip → that CO test inactive", () => {
  const ok = () => true;
  const target = targetRows(ok);
  assert.equal(target.length, 70);
  assert.equal(decide(target, []).filter((d) => d.kind === "create").length, 70);
  const asLive = (r: (typeof target)[number]): LiveRow => ({ id: r.id, level: r.level, skill: r.skill, taskType: r.taskType, examFamily: r.examFamily, title: r.title, prompt: r.prompt, payload: JSON.parse(JSON.stringify(r.payload)), topicTag: r.topicTag, timeLimitSeconds: r.timeLimitSeconds, active: r.active });
  const live = target.map(asLive);
  assert.equal(decide(target, live).filter((d) => d.kind === "already").length, 70);
  const drift = clone(live); (drift[0].payload as { test: number }).test = 9;
  assert.equal(decide(target, drift).filter((d) => d.kind === "blocked").length, 1);
  assert.match(JSON.stringify(decide(target, [{ ...live[3], id: "someone-else" }]).find((d) => d.kind === "blocked")), /already live as someone-else/);
  const bad = targetRows(() => false);
  assert.ok(bad.filter((r) => r.skill === "COMPREHENSION_ORALE").every((r) => !r.active)); assert.ok(bad.filter((r) => r.skill === "COMPREHENSION_ECRITE").every((r) => r.active));
});
await t("every RR-423 gate PASSES on the shipped state", () => {
  const bad = Object.entries(GATES).map(([n, g]) => [n, g()] as const).filter(([, p]) => p.length);
  assert.deepEqual(bad.map(([n, p]) => `${n}: ${p.slice(0, 3).join(" | ")}`), []);
});

console.log(`RR-423 tests: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);

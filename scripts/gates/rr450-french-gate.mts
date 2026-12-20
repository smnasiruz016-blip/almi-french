// RR-450 gate (AlmiFrench, 17 Dec 2026): the 17 Dec inventory findings, kept fixed.
//
//   M1 MODELS   model answers never reach the page before the learner submits: the served item has no models
//               (stripAnswers, run on every item that has them), the composer shows them only from the submit result,
//               the submit route returns them only after the attempt; a pack task needs an answer before its models
//   P1 PICKER   every door × level × skill cell, for several learners, run by the REAL pure picker (learnerOrder,
//               seenThisRound, nextPick) in sets of the real run length: no repeat within a run, no repeat across "Next
//               set" until the whole pool is seen, every item and every task type reached within ceil(pool / run)
//               sets, and different learners get different orders; the session uses it (no Math.random), and the run
//               page offers "Next set"
//   H1 HEADER   the header follows sign-in: navFor(useSignedIn()) on desktop and mobile, Account when signed in, no
//               start button for a signed-in learner, /api/me says only loggedIn
//   W1 COUNTER  the writing counter and its target are both words; every writing task has a plausible word target
//   C1 CLAIMS   no "adaptive", no card-trial line, no "full-length practice across all four skills", no "full mock";
//               "timed" only where the whole-test runner really counts down and auto-submits
//
//   npx tsx scripts/gates/rr450-french-gate.mts              → GREEN or RED with the rule that failed
//   npx tsx scripts/gates/rr450-french-gate.mts --red=all    → each injected fault must turn the gate RED by its own rule
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const rd = (p: string) => readFileSync(join(ROOT, p), "utf8").replace(/\r\n/g, "\n");

type Seed = { level: string; skill: string; taskType: string; examFamily?: string | null; active?: boolean; topicTag?: string | null; title: string; payload: Record<string, unknown> };
const seed: Seed[] = [];
for (const l of ["a1", "a2", "b1", "b2", "c1", "c2"]) seed.push(...((await import(`../seed/${l}.ts`)).ITEMS as Seed[]));
seed.push(...(JSON.parse(rd("src/content/factory/fr-factory-items.json")).items as Seed[]));
const pool = (await import("../../src/lib/french/pool")) as unknown as Record<string, (...a: never[]) => unknown>;
const { stripAnswers } = (await import("../../src/lib/french/session")) as { stripAnswers: (i: unknown) => { payload: Record<string, unknown> } };
const { EXAMS } = (await import("../../src/lib/french/exams")) as { EXAMS: { id: string; family: string }[] };
const { LEVELS } = (await import("../../src/lib/french/types")) as { LEVELS: string[] };
// RR-483: "full mock" is true only while every RR-483 mock has all four sections (CO, CE, EE, EO)
const { allRows, PACK, mockSlug } = (await import("../../src/lib/rr483/bank")) as unknown as { allRows: () => { id: string; skill: string }[]; PACK: { mocks: { mock_id: string }[] }; mockSlug: (m: { mock_id: string }) => string };
const MOCKS_COMPLETE = PACK.mocks.length > 0 && PACK.mocks.every((m) => new Set(allRows().filter((r) => r.id.startsWith(`rr483-${mockSlug(m)}-`)).map((r) => r.skill)).size === 4);

const F = {
  session: "src/lib/french/session.ts",
  composer: "src/components/french/Composer.tsx",
  submit: "src/app/api/french/submit/route.ts",
  packAction: "src/app/(app)/practice/packs/actions.ts",
  packForm: "src/components/french/PackTaskForm.tsx",
  packAnswer: "src/lib/rr423/pack-answer.ts",
  runPage: "src/app/(app)/practice/session/[sessionId]/page.tsx",
  header: "src/components/GlobalHeader.tsx",
  nav: "src/components/header-nav.ts",
  desk: "src/components/HeaderAuthNav.tsx",
  mob: "src/components/HeaderMobileMenu.tsx",
  me: "src/app/api/me/route.ts",
  testRunner: "src/components/french/TestRunner.tsx",
  counter: "src/components/french/WordCounter.tsx",
};
function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(join(ROOT, dir))) {
    const p = `${dir}/${n}`;
    if (statSync(join(ROOT, p)).isDirectory()) { if (!/^src\/(data|content|generated)$/.test(p)) walk(p, out); } else if (/\.(tsx?|mts)$/.test(n)) out.push(p);
  }
  return out;
}
interface World {
  files: Map<string, string>;
  items: Seed[];
  strip: (i: unknown) => { payload: Record<string, unknown> };
  pick: { order: (ids: string[], k: string) => string[]; seen: (p: string[], h: string[]) => Set<string>; next: (o: string[], s: Set<string>, r: string[]) => string | null };
  mocksComplete: boolean;
}
function load(): World {
  const files = new Map<string, string>();
  for (const p of walk("src")) files.set(p, rd(p));
  return {
    files,
    items: seed.map((x) => ({ ...x })),
    strip: stripAnswers,
    pick: { order: pool.learnerOrder as never, seen: pool.seenThisRound as never, next: pool.nextPick as never },
    mocksComplete: MOCKS_COMPLETE,
  };
}
const famOf = (f: string) => (f === "DELF-DALF" ? "DELF_DALF" : f);
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1");
const SKILLS = ["COMPREHENSION_ECRITE", "COMPREHENSION_ORALE", "EXPRESSION_ECRITE", "EXPRESSION_ORALE"];
const LEARNERS = ["learner-a", "learner-b", "learner-c"];

function check(w: World): [string, string][] {
  const bad: [string, string][] = [];
  const f = (p: string) => w.files.get(p) ?? "";

  // M1
  const withModels = w.items.filter((it) => Array.isArray(it.payload?.models) && (it.payload.models as unknown[]).length);
  if (!withModels.length) bad.push(["M1", "no item with model answers found — update this gate"]);
  for (const it of withModels) if ("models" in w.strip({ id: "x", ...it }).payload) bad.push(["M1", `"${it.title}": the served item still carries its model answers`]);
  const comp = strip(f(F.composer));
  const resultBlock = comp.indexOf("if (result)");
  const renders = [...comp.matchAll(/<ModelAnswers\b[^>]*>/g)];
  if (!renders.length) bad.push(["M1", "the composer no longer shows model answers after a result"]);
  for (const r of renders) {
    if (r.index! < resultBlock || r.index! > comp.indexOf("return (", resultBlock + 30) + 0 && r.index! > comp.indexOf("</>", resultBlock)) bad.push(["M1", "the composer renders <ModelAnswers> outside the after-result block"]);
    if (!/models=\{result\.models\}/.test(r[0])) bad.push(["M1", "the composer's models do not come from the submit result"]);
  }
  if (/p\.models|payload\.models/.test(comp)) bad.push(["M1", "the composer reads models from the served item"]);
  const sub = strip(f(F.submit));
  const att = sub.indexOf("frenchAttempt.create");
  const mret = sub.search(/NextResponse\.json\(\{[^}]*\bmodels\b/);
  if (mret < 0 || att < 0 || mret < att) bad.push(["M1", "the submit route does not return the models after the attempt"]);
  const pa = strip(f(F.packAction));
  if (!/packWords\(answer\) < MIN_PACK_WORDS\) return \{ ok: false/.test(pa) || pa.indexOf("MIN_PACK_WORDS) return") > pa.indexOf("model: u.model")) bad.push(["M1", "a pack task returns its models without an answer"]);
  if (!/<textarea[^>]*\brequired\b/.test(f(F.packForm))) bad.push(["M1", "the pack answer box is not required"]);
  if (!/MIN_PACK_WORDS = [1-9]/.test(f(F.packAnswer))) bad.push(["M1", "MIN_PACK_WORDS is not a positive number"]);

  // P1
  const ses = strip(f(F.session));
  if (/Math\.random/.test(ses)) bad.push(["P1", "session.ts still draws with Math.random"]);
  if (!/learnerOrder\(/.test(ses) || !/seenThisRound\(/.test(ses) || !/nextPick\(/.test(ses)) bad.push(["P1", "session.ts does not pick through learnerOrder/seenThisRound/nextPick"]);
  if (!/data-testid="next-set"[\s\S]{0,200}Next set/.test(f(F.runPage)) || !/startSession\(/.test(f(F.runPage))) bad.push(["P1", 'the finished run offers no "Next set" that starts the next set']);
  const sweepMissing = typeof w.pick.order !== "function" || typeof w.pick.seen !== "function" || typeof w.pick.next !== "function";
  if (sweepMissing) bad.push(["P1", "pool.ts has no learner sweep (learnerOrder / seenThisRound / nextPick)"]);
  const active = sweepMissing ? [] : w.items.map((it, i) => ({ ...it, id: `i${i}` })).filter((it) => it.active !== false && it.topicTag !== "rr423-test");
  const reachedTypes = new Set<string>();
  let cells = 0;
  for (const ex of EXAMS) for (const level of LEVELS) for (const skill of SKILLS) {
    const fam = famOf(ex.family);
    const cell = active.filter((it) => it.level === level && it.skill === skill && (it.examFamily == null || it.examFamily === fam));
    if (!cell.length) continue;
    cells++;
    const ids = cell.map((c) => c.id);
    const run = Math.min(skill.startsWith("COMPREHENSION") ? 8 : 3, ids.length);
    const orders: string[] = [];
    for (const who of LEARNERS) {
      const order = w.pick.order(ids, `${who}|${fam}|${level}|${skill}`);
      orders.push(order.join(","));
      const history: string[] = [];
      const sets = Math.ceil(ids.length / run);
      for (let s = 0; s < sets; s++) {
        const seenR = w.pick.seen(ids, history);
        const served: string[] = [];
        for (let k = 0; k < run; k++) {
          const id = w.pick.next(order, w.pick.seen(ids, history), served);
          if (!id) break;
          if (served.includes(id)) { bad.push(["P1", `${ex.id} ${level} ${skill}: an item repeats within a run`]); break; }
          // a repeat is wrong only while the round is unfinished (the run's own items plus the round's earlier ones do
          // not yet cover the pool); once they do, a new round starts, and that is the design
          if (seenR.has(id) && new Set([...seenR, ...served]).size < ids.length) { bad.push(["P1", `${ex.id} ${level} ${skill}: "Next set" repeats an item before the pool is seen`]); break; }
          served.push(id);
        }
        history.push(...served);
      }
      const reached = new Set(history);
      if (reached.size !== ids.length) { bad.push(["P1", `${ex.id} ${level} ${skill} (${who}): ${reached.size} of ${ids.length} items reached in ${Math.ceil(ids.length / run)} sets`]); }
      for (const it of cell) if (reached.has(it.id)) reachedTypes.add(`${skill}:${it.taskType}`);
    }
    if (ids.length >= 3 && new Set(orders).size === 1) bad.push(["P1", `${ex.id} ${level} ${skill}: every learner gets the same order`]);
  }
  for (const it of active) if (!reachedTypes.has(`${it.skill}:${it.taskType}`)) { bad.push(["P1", `task type ${it.skill}:${it.taskType} is never reached`]); break; }
  if (cells === 0 && !sweepMissing) bad.push(["P1", "no cells"]);

  // H1
  const gh = strip(f(F.header));
  if (/Log in/.test(gh) || !/<HeaderAuthNav\s*\/>/.test(gh)) bad.push(["H1", "the header shell has a fixed link list instead of <HeaderAuthNav />"]);
  const hn = f(F.nav);
  const si = hn.slice(hn.indexOf("SIGNED_IN_NAV"), hn.indexOf("] as const", hn.indexOf("SIGNED_IN_NAV")));
  if (!/"Account"/.test(si) || /Log in/.test(si)) bad.push(["H1", "the signed-in links do not show Account, or still show Log in"]);
  for (const p of [F.desk, F.mob]) {
    const s = strip(f(p));
    if (!/=\s*useSignedIn\(\)/.test(s) || !/navFor\(signedIn\)/.test(s)) bad.push(["H1", `${p} does not take its links from navFor(useSignedIn())`]);
    if (!/signedIn(?: !== false)? \? null : \(/.test(s)) bad.push(["H1", `${p} shows the start button to a signed-in learner`]);
  }
  const me = strip(f(F.me));
  if (!/NextResponse\.json\(\{ loggedIn: Boolean\(user\) \}/.test(me) || /user\.(email|id|name)/.test(me)) bad.push(["H1", "/api/me must say only loggedIn"]);

  // W1
  if (!/const words = packWords\(text\);/.test(comp)) bad.push(["W1", "the composer does not count words"]);
  // RR-483: the counter moved to <WordCounter> (official rule or a labelled practice target, both in words)
  const counter = strip(f(F.counter));
  const oldCounter = /\{words\} words\{p\.wordMin \? ` · target \$\{p\.wordMin\}–\$\{p\.wordMax \?\? p\.wordMin\} words`/.test(comp);
  const newCounter = /<WordCounter text=\{text\}/.test(comp) && /\{n\}<\/span> words/.test(counter) && /\$\{rule\.min\}–\$\{rule\.max\} words`/.test(counter) && /words \(not an official limit\)/.test(counter);
  if (!oldCounter && !newCounter) bad.push(["W1", "the counter and the target are not both labelled words"]);
  if (/characters?|caractères/i.test(comp)) bad.push(["W1", "the composer mentions characters next to a word target"]);
  for (const it of w.items) {
    if (it.skill !== "EXPRESSION_ECRITE") continue;
    const a = Number(it.payload.wordMin), b = Number(it.payload.wordMax ?? it.payload.wordMin);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 10 || b > 1000 || a > b) bad.push(["W1", `${it.level} "${it.title}": word target ${it.payload.wordMin}–${it.payload.wordMax} is not a plausible word range`]);
  }

  // C1
  const timedOk = /setInterval\(/.test(f(F.testRunner)) && /left <= 0 && !result && !busy(?: && !error)?\) void submit\(/.test(f(F.testRunner));
  for (const [p, raw] of w.files) {
    if (p.startsWith("scripts/")) continue;
    const s = strip(raw);
    const m = s.match(w.mocksComplete ? /adaptive|adjusts to your level|before the trial ends|full-length practice across|full-length mock/i : /adaptive|adjusts to your level|before the trial ends|full-length practice across|full[ -]mock|full-length mock/i);
    if (m) bad.push(["C1", `${p}: "${m[0]}"`]);
    if (/\btimed\b/i.test(s.replace(/timed out/gi, "")) && !timedOk) bad.push(["C1", `${p}: says "timed" but the whole-test runner does not count down and auto-submit`]);
  }
  return bad;
}

const sub = (w: World, p: string, a: string | RegExp, b: string) => {
  const s = w.files.get(p)!;
  const t = s.replace(a, b);
  if (t === s) throw new Error(`fault could not be injected in ${p}: ${a}`);
  w.files.set(p, t);
};
const FAULTS: Record<string, [string, (w: World) => void]> = {
  "serve-models": ["M1", (w) => { w.strip = (i) => i as { payload: Record<string, unknown> }; }],
  "composer-early": ["M1", (w) => sub(w, F.composer, `        {busy ? "Scoring…" : "Submit for an estimate"}\n      </button>\n`, `        {busy ? "Scoring…" : "Submit for an estimate"}\n      </button>\n      <ModelAnswers models={result?.models ?? []} written={isWriting} />\n`)],
  "composer-payload": ["M1", (w) => sub(w, F.composer, "models={result.models}", "models={(p as any).models}")],
  "route-no-models": ["M1", (w) => sub(w, F.submit, /, models \}\);/, " });")],
  "pack-empty": ["M1", (w) => sub(w, F.packAction, /  if \(packWords\(answer\) < MIN_PACK_WORDS\)[^\n]*\n/, "")],
  "pack-optional": ["M1", (w) => sub(w, F.packForm, "<textarea name=\"answer\" required", "<textarea name=\"answer\"")],
  "random-pick": ["P1", (w) => { w.pick = { ...w.pick, next: (o, _s, r) => { const left = o.filter((x) => !r.includes(x)); return left.length ? left[Math.floor(Math.random() * left.length)] : null; } }; }],
  "no-memory": ["P1", (w) => { w.pick = { ...w.pick, seen: () => new Set() }; }],
  "same-order": ["P1", (w) => { const o = w.pick.order; w.pick = { ...w.pick, order: (ids) => o(ids, "everyone") }; }],
  "session-random": ["P1", (w) => sub(w, F.session, "return nextPick(", "return Math.random() < 2 && nextPick(")],
  "no-next-set": ["P1", (w) => sub(w, F.runPage, "Next set →", "Done")],
  "static-header": ["H1", (w) => sub(w, F.header, "<HeaderAuthNav />", `<a href="/login">Log in</a>`)],
  "mobile-static": ["H1", (w) => sub(w, F.mob, "navFor(signedIn)", "SIGNED_OUT_NAV")],
  "cta-signed-in": ["H1", (w) => sub(w, F.desk, "signedIn !== false ? null : (", "true ? (")],
  "me-leaks": ["H1", (w) => sub(w, F.me, "{ loggedIn: Boolean(user) }", "{ loggedIn: Boolean(user), email: user?.email }")],
  "count-chars": ["W1", (w) => sub(w, F.composer, "const words = packWords(text);", "const words = text.trim().length;")],
  "target-no-unit": ["W1", (w) => sub(w, F.counter, "${rule.min}–${rule.max} words`", "${rule.min}–${rule.max}`")],
  "band-in-chars": ["W1", (w) => { const i = w.items.findIndex((x) => x.skill === "EXPRESSION_ECRITE"); w.items[i] = { ...w.items[i], payload: { ...w.items[i].payload, wordMin: 900, wordMax: 1400 } }; }],
  "adaptive": ["C1", (w) => sub(w, "src/app/pricing/page.tsx", "Your own order through each level", "Adaptive practice")],
  "card-trial": ["C1", (w) => sub(w, "src/app/page.tsx", "There is no card trial", "Cancel before the trial ends")],
  "timed-without-clock": ["C1", (w) => sub(w, F.testRunner, "setInterval(", "setTimeout(")],
  "mock-incomplete": ["C1", (w) => { w.mocksComplete = false; }],
};

const red = process.argv.find((a) => a.startsWith("--red="))?.slice(6);
if (red) {
  const names = red === "all" ? Object.keys(FAULTS) : red.split(",");
  let ok = 0;
  for (const n of names) {
    const [rule, inject] = FAULTS[n];
    const w = load();
    inject(w);
    const hit = check(w).filter(([r]) => r === rule);
    if (hit.length) { ok++; console.log(`RED   --red=${n.padEnd(20)} → ${rule}  ${hit[0][1].slice(0, 110)}`); } else console.log(`✗ --red=${n} did NOT turn ${rule} red`);
  }
  if (ok !== names.length) process.exit(1);
  console.log(`✓ all ${ok} injected fault(s) turned the gate RED by their own rule`);
} else {
  const w = load();
  console.log(`=== RR-450 French gate — ${w.items.length} bank items · ${w.files.size} source files ===`);
  const bad = check(w);
  if (bad.length) { for (const [r, m] of bad.slice(0, 30)) console.error(`✗ ${r}  ${m}`); console.error(`RED — ${bad.length} problem(s)`); process.exit(1); }
  console.log("✓ M1 models only after submit · P1 learner sweep, Next set, every item and task type reached · H1 header follows sign-in · W1 counter and target in words · C1 no false claim");
}

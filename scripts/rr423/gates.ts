// RR-423 · the gates. Each returns its problems (empty = PASS); `npm run gate:rr423` runs them all and fails the build on any problem;
// scripts/rr423/sabotage-rr423.mts breaks each one on purpose and proves it turns RED, then GREEN after the restore. Every gate reads
// the source production consumes: the shipped content file, the built payloads, the app's own files, the clips.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { allProblems } from "../../src/lib/rr423/validate";
import { allTests, buildTest } from "../../src/lib/rr423/content";
import { sanitizeTest } from "../../src/lib/rr423/test";
import { spokenText } from "../../src/lib/rr423/audio";
import { packProblems } from "../../src/lib/rr423/pack-checks";
import { RR423_KEYS } from "../../src/lib/rr423/bank";
import { md5Problems } from "./inputs";
import { audioJobs } from "./jobs";

const ROOT = process.cwd();
const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
const walk = (dir: string, re: RegExp): string[] =>
  !existsSync(dir) ? [] : readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p, re) : re.test(n) ? [p] : []; });
const rel = (f: string) => relative(ROOT, f).split("\\").join("/");

export const gateMd5 = () => md5Problems();

/** G2: every shipped test in its official shape; every item has one valid key and a why; matching answers inside their letters */
export function gateShapes(): string[] {
  const r = allProblems();
  const out = [...r.problems];
  if (r.checked !== 70) out.push(`expected 70 test modules, the content has ${r.checked}`);
  if (r.items !== 1795) out.push(`expected 1,795 items, the content has ${r.items}`);
  return out;
}

/** G3: no key, no why and no CO script in what the client receives before submit */
export function gateKeysServerSide(sanitize = sanitizeTest): string[] {
  const out: string[] = [];
  for (const r of allTests()) {
    const p = buildTest(r.exam, r.module, r.test);
    const json = JSON.stringify(sanitize(p));
    const where = `${r.exam.key} T${r.test.n} ${r.module}`;
    if (/"answer"\s*:/.test(json)) out.push(`${where}: a key ("answer") is in the client payload`);
    if (/"why"\s*:/.test(json)) out.push(`${where}: a why is in the client payload`);
    for (const t of p.teile) {
      // a why that only repeats the task's own words (e.g. a person's description of DELF A2 CE part 1) is not a leak: those words are
      // on the page for everyone. A leak is a why whose text is in the client copy but NOT in the task material.
      const taskText = JSON.stringify({ texts: t.texts, ads: t.ads, opinions: t.opinions, personen: t.personen, anweisung: t.anweisung, thema: t.thema, frage: t.frage, stems: t.items.map((x) => [x.stem, x.options]) });
      for (const i of t.items) {
        const w = JSON.stringify(i.why).slice(1, -1);
        if (i.why.length > 25 && json.includes(w) && !taskText.includes(w)) out.push(`${where} ${i.id}: its why is in the client payload`);
      }
    }
    if (r.module === "co") for (const t of p.teile) for (const x of t.texts) if (json.includes(JSON.stringify(x.body.slice(0, 60)).slice(1, -1))) out.push(`${where} part ${t.n}: a CO script is in the client payload`);
  }
  const page = readFileSync(join(ROOT, "src", "app", "(app)", "practice", "tests", "[itemId]", "page.tsx"), "utf8");
  if (!/payload=\{sanitizeTest\(p(, mode)?\)\}/.test(page) || /payload=\{(item\.payload|p)\}/.test(page)) out.push("the test page does not send the sanitized copy");
  const route = readFileSync(join(ROOT, "src", "app", "api", "french", "test", "submit", "route.ts"), "utf8");
  if (!/scoreTest\(item\.payload, body\.response\)/.test(route) || !/review: reviewTest\(/.test(route)) out.push("the test submit route does not score from the server-side payload");
  return out;
}

/** G5: every clip (470 test + 2 DALF C2 + 96 live) rendered from its own script, the file that was checked, listen check passed */
export function gateAudio(): string[] {
  const out: string[] = [];
  const mf = join(ROOT, "src", "content", "rr423-audio", "manifest.json");
  if (!existsSync(mf)) return ["no audio manifest"];
  const m = JSON.parse(readFileSync(mf, "utf8")) as Record<string, { file: string; sha256: string; textSha256: string; listen: { ok: boolean } }>;
  const jobs = audioJobs();
  const by = (s: string) => jobs.filter((j) => j.source === s).length;
  if (by("test") !== 470 || by("c2") !== 2 || by("live") !== 96) out.push(`expected 470 test + 2 C2 + 96 live clips, found ${by("test")} + ${by("c2")} + ${by("live")}`);
  for (const j of jobs) {
    const e = m[j.clip.id];
    if (!e) { out.push(`${j.key}: no checked clip ${j.clip.id} (its script changed, or it was never rendered)`); continue; }
    if (e.textSha256 !== sha(spokenText(j.clip.lines))) out.push(`${j.key}: the clip was checked against another text`);
    const f = join(ROOT, "public", ...e.file.split("/"));
    if (!existsSync(f)) out.push(`${j.key}: clip file missing`);
    else if (sha(readFileSync(f)) !== e.sha256) out.push(`${j.key}: the clip file is not the one that was listen-checked (different bytes)`);
    if (!e.listen.ok) out.push(`LISTEN ${j.key}: listen check failed`);
  }
  return out;
}

/** G5: no paid TTS anywhere in the app */
export function gatePaidTts(): string[] {
  const out: string[] = [];
  for (const f of walk(join(ROOT, "src"), /\.(ts|tsx)$/)) {
    const s = readFileSync(f, "utf8");
    if (/api\.openai\.com\/v1\/audio\/speech|\/audio\/speech["'`]/.test(s)) out.push(`${rel(f)}: calls the paid OpenAI speech (TTS) endpoint`);
    if (/\bsynthesize(Speech|Dialogue)\b/.test(s)) out.push(`${rel(f)}: uses the removed paid TTS helper`);
    if (/["']tts-1(-hd)?["']/.test(s) && !/src\/lib\/ai\/models\.ts$/.test(rel(f))) out.push(`${rel(f)}: names the paid tts-1 model`);
    if (/texttospeech|elevenlabs|polly\.|cognitiveservices/i.test(s)) out.push(`${rel(f)}: names a paid speech service`);
  }
  const route = readFileSync(join(ROOT, "src", "app", "api", "french", "audio", "[itemId]", "route.ts"), "utf8");
  if (/@\/lib\/ai\//.test(route) || /fetch\(/.test(route)) out.push("the audio route imports an AI helper or makes a network call");
  if (!/"Audio unavailable"/.test(route)) out.push('the audio route does not say "Audio unavailable" for a missing clip');
  return out;
}

/** G6: no page claims official status, an official score or an official CLB/NCLC result ("not an official …" is fine) */
const CLAIMS: RegExp[] = [
  /(?:résultat|score|note|niveau|attestation|certificat)s?\s+officiel(?:le)?s?/gi,
  /officiel(?:le)?s?\s+(?:résultat|score|note|niveau)/gi,
  /official\s+(?:TCF|TEF|DELF|DALF\s+)?(?:score|scores|result|results|rating|grade|certificate|level)/gi,
  /\b(?:your|votre|ton)\s+(?:NCLC|CLB)\s+(?:is|est)\b/gi,
  /\bofficial\s+(?:NCLC|CLB)\b/gi,
  /\b(?:NCLC|CLB)\s+officiel/gi,
  /\b(?:approved|endorsed|certified|accredited|licensed)\s+by\s+(?:France [ÉE]ducation|Le français des affaires|CCI|IRCC|the CIEP)/gi,
  /\b(?:agréé|certifié|reconnu)\s+par\s+(?:France [ÉE]ducation|Le français des affaires|la CCI|IRCC)/gi,
  /\breal\s+(?:TCF|TEF|DELF|DALF)\s+(?:exam|questions|papers|test)\b/gi,
  /\bofficial\s+(?:TCF|TEF|DELF|DALF)\s+(?:practice test|mock|partner)\b/gi,
];
const NEGATION = /\b(not|never|no|isn't|aren't|nor|without|ne|pas|non|jamais|aucun|aucune|ni)\b[^.!?]{0,60}$/i;
export function honestProblems(text: string, where: string): string[] {
  const out: string[] = [];
  for (const re of CLAIMS)
    for (const m of text.matchAll(re)) {
      const before = text.slice(Math.max(0, (m.index ?? 0) - 80), m.index ?? 0);
      if (!NEGATION.test(before)) out.push(`${where}: "${m[0]}" (no negation before it)`);
    }
  return out;
}
/** every page, component, library and content file of the app (the RR-423 content file included: every string the pages show) */
export const HONEST_FILES = () => walk(join(ROOT, "src"), /\.(ts|tsx|json|md)$/);
export function gateHonest(): string[] {
  const out: string[] = [];
  for (const f of HONEST_FILES()) out.push(...honestProblems(readFileSync(f, "utf8"), rel(f)));
  const labels = readFileSync(join(ROOT, "src", "lib", "rr423", "labels.ts"), "utf8");
  for (const must of ["TCF and DELF/DALF are tests of France Éducation international", "TEF is a test of Le français des affaires (CCI Paris Île-de-France)", "AlmiFrench is not affiliated", "not a CEFR, CLB or NCLC result"])
    if (!labels.includes(must)) out.push(`labels.ts lost the line "${must}"`);
  const test = readFileSync(join(ROOT, "src", "lib", "rr423", "test.ts"), "utf8");
  if (!test.includes('"AlmiFrench practice estimate, not an official score"')) out.push("the score label is missing");
  return out;
}

/** G4: no model in a task view, nothing of a pack lost, the C2 line on the C2 pages, the recording's script not before submit */
export function gatePacks(): string[] {
  const out = packProblems().problems;
  const unit = readFileSync(join(ROOT, "src", "app", "(app)", "practice", "packs", "[exam]", "[unit]", "page.tsx"), "utf8");
  if (!/e\.name === "DALF C2" && <p[^>]*>\{C2_NOTE\}/.test(unit)) out.push("the DALF C2 page does not say it has no scored items");
  if (!/<PackMarkdown blocks=\{u\.task\} \/>/.test(unit) || /blocks=\{u\.model\}/.test(unit)) out.push("the pack page shows more than the task before submit");
  return out;
}

/** the build's seed:prod never writes an RR-423 row; once written, reconcile keeps them and verify counts them; pools exclude them */
export function gateSeedPath(): string[] {
  const out: string[] = [];
  const a = readFileSync(join(ROOT, "scripts", "seed", "append.ts"), "utf8");
  if (!/const ALL: Prisma\.FrenchItemCreateManyInput\[\] = \[\.\.\.A1, \.\.\.A2, \.\.\.B1, \.\.\.B2, \.\.\.C1, \.\.\.C2\];/.test(a)) out.push("append.ts's ALL is no longer the seed bank only");
  if (/almifrench_content|buildTest|RR423_ROWS|targetRows/.test(a)) out.push("append.ts reads RR-423 content: a deploy could write it");
  // RR-483 keeps its own mock rows too (RR483_KEYS): allowed after RR423_KEYS
  if (!/new Set\(\[\.\.\.FACTORY_KEYS, \.\.\.RR423_KEYS(, \.\.\.RR483_KEYS)?\]\)/.test(a)) out.push("append.ts's reconcile would DEACTIVATE the owner's RR-423 rows (their keys are not kept)");
  if (!/FACTORY_KEYS\.has\(key\(r\)\) \|\| RR423_KEYS\.has\(key\(r\)\)( \|\| RR483_KEYS\.has\(key\(r\)\))?\)/.test(a)) out.push("append.ts's verify does not count the owner's RR-423 rows (the next deploy would fail)");
  if (RR423_KEYS.size !== 70) out.push(`RR423_KEYS has ${RR423_KEYS.size} keys, expected 70`);
  const session = readFileSync(join(ROOT, "src", "lib", "french", "session.ts"), "utf8");
  if ((session.match(/topicTag: \{ not: TEST_TOPIC \}/g) ?? []).length < 2) out.push("the practice pools do not exclude the whole tests");
  const submit = readFileSync(join(ROOT, "src", "app", "api", "french", "submit", "route.ts"), "utf8");
  if (!/if \(isFrTest\(item\.payload\)\) return NextResponse\.json/.test(submit)) out.push("the per-item submit route would score a whole test");
  return out;
}

export const GATES: Record<string, () => string[]> = {
  "inputs md5": gateMd5,
  "shapes and keys": gateShapes,
  "keys server-side": () => gateKeysServerSide(),
  "audio clips": gateAudio,
  "no paid TTS": gatePaidTts,
  "honest pages": gateHonest,
  "packs": gatePacks,
  "seed path": gateSeedPath,
};

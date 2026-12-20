// RR-495 · audio audit over an export of the LIVE bank (file only, no DB): for every active listening row (and every CO text of a
// whole test, and every EO examiner prompt of a mock) the clip it plays is worked out from its OWN current script (clipFor), then:
//   A1 the clip is in the manifest, its listen check passed, and the mp3 is on disk with the manifest's sha256
//   A2 numbers and years: every number in the script (digits, or French number words) is heard in the stored offline Whisper
//      transcript (scripts/rr423/transcripts*.json, scripts/rr483/transcripts.json); a clip with a missing number is listed
//   npx tsx scripts/rr495/audio-audit.mts <bank-export.json> [<out.json>]
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { clipFor, clipOfLines, MANIFEST } from "../../src/lib/rr423/clip-for-item";
import { spokenText } from "../../src/lib/rr423/audio";
import { isFrTest } from "../../src/lib/rr423/format";

const [bankFile, outFile] = process.argv.slice(2);
type Row = { id: string; level: string; title: string; skill: string; active: boolean; createdAt: string; payload: Record<string, unknown> };
const bank = (JSON.parse(readFileSync(bankFile, "utf8")) as Row[]).filter((r) => r.active);
const ears: Record<string, string> = {};
for (const f of ["scripts/rr423/transcripts.json", "scripts/rr423/transcripts2.json", "scripts/rr483/transcripts.json"]) {
  if (!existsSync(f)) continue;
  const j = JSON.parse(readFileSync(f, "utf8")) as { clips: Record<string, string> };
  for (const [k, v] of Object.entries(j.clips)) if (!ears[k]) ears[k] = v; // first ear kept; the second file is the second ear
  if (f.endsWith("transcripts2.json")) for (const [k, v] of Object.entries(j.clips)) ears[`${k}#2`] = v;
}

const UNITS: Record<string, number> = { zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100, cents: 100, mille: 1000 };
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, " ").replace(/-/g, " ");
/** the numbers a text says: digit groups ("1 500", "14h30" → 14, 30) plus simple French number words summed in runs */
function numbersOf(s: string): number[] {
  const out: number[] = [];
  const t = norm(s).replace(/(\d)[  .](?=\d{3}\b)/g, "$1");
  for (const m of t.matchAll(/\d+/g)) out.push(Number(m[0]));
  let run: number | null = null, cur = 0;
  for (const w of t.split(/[^a-z0-9]+/)) {
    if (w in UNITS && !(w === "un" || w === "une")) {
      const v = UNITS[w];
      if (v === 100 || v === 1000) { cur = (cur || 1) * v; run = (run ?? 0); if (v === 1000) { run += cur; cur = 0; } }
      else cur += v;
      run = run ?? 0;
    } else if (w === "et" && run !== null) continue;
    else if (run !== null) { out.push(run + cur); run = null; cur = 0; }
  }
  if (run !== null) out.push(run + cur);
  return out;
}

type Clip = { who: string; id: string; text: string; createdAt: string };
const clips: Clip[] = [];
for (const r of bank) {
  const p = r.payload;
  if (isFrTest(p)) {
    if (p.module === "co") p.teile.forEach((t, ti) => t.texts.forEach((_x, xi) => { const c = clipFor(r, ti + 1, xi); if (c) clips.push({ who: `${r.id} part ${ti + 1} text ${xi}`, id: c.id, text: spokenText(c.lines), createdAt: r.createdAt }); }));
    continue;
  }
  if (r.skill === "EXPRESSION_ORALE" && Array.isArray(p.examinerLines)) {
    const c = clipOfLines(p.examinerLines as { voice: string; text: string }[]);
    clips.push({ who: `${r.id} examiner`, id: c.id, text: spokenText(c.lines), createdAt: r.createdAt });
    continue;
  }
  const c = clipFor(r);
  if (c) clips.push({ who: r.id, id: c.id, text: spokenText(c.lines), createdAt: r.createdAt });
}

const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const a1: string[] = [], a2: { who: string; id: string; missing: number[]; ear: string }[] = [];
const seen = new Set<string>();
let withNumbers = 0;
for (const c of clips) {
  const e = MANIFEST[c.id];
  if (!e) { a1.push(`${c.who}: clip ${c.id} not in the manifest (served as "Audio unavailable")`); continue; }
  if (!e.listen.ok) { a1.push(`${c.who}: clip ${c.id} listen check not passed (never served)`); continue; }
  const f = join("public", ...e.file.split("/"));
  if (!existsSync(f)) { a1.push(`${c.who}: ${e.file} missing on disk`); continue; }
  if (seen.has(c.id)) continue;
  seen.add(c.id);
  if (sha(readFileSync(f)) !== e.sha256) a1.push(`${c.who}: ${e.file} sha256 differs from the manifest`);
  const want = numbersOf(c.text);
  if (!want.length) continue;
  withNumbers++;
  const ear = ears[c.id];
  if (!ear) { a2.push({ who: c.who, id: c.id, missing: want, ear: "(no stored transcript)" }); continue; }
  const heard = new Set([...numbersOf(ear), ...numbersOf(ears[`${c.id}#2`] ?? "")]);
  const missing = want.filter((n) => !heard.has(n));
  if (missing.length) a2.push({ who: c.who, id: c.id, missing, ear });
}
console.log(`active rows ${bank.length} · clips served ${clips.length} (distinct ${seen.size}) · with numbers ${withNumbers}`);
console.log(`A1 problems: ${a1.length}`);
for (const x of a1) console.log(`  A1 ${x}`);
console.log(`A2 clips with a number not found in the stored ear transcript: ${a2.length}`);
for (const x of a2) console.log(`  A2 ${x.who} ${x.id} missing ${x.missing.join(",")}`);
if (outFile) writeFileSync(outFile, JSON.stringify({ a1, a2, clips: clips.filter((c) => a2.some((x) => x.id === c.id)) }, null, 1));

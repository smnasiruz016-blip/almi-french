// RR-495 gate (build): the final audit's fixes stay fixed. File-only: never reads the DB.
//   D1 the 8 DALF orals (owner GREEN) are on the official slot in the seed: 60 min preparation, 30:00, no "practice" label
//   D2 the DALF formats carry the slot label, and every page that shows the DALF oral timer names it (Composer, the speaking
//      timer, the format table)
//   S1 DALF C2 is two épreuves /50 with a 10/50 floor wherever its scale is stated (exam fact, estimate note, pricing, guide)
//   P1 pages: /nclc main can shrink at 430 px; no "Best value" on a one-plan pricing page; no duplicated words on /account;
//      the guide and citizenship CTAs are sign-in aware (no bare /signup link)
//   npx tsx scripts/gates/rr495-french-gate.mts              → GREEN or RED with the rule that failed
//   npx tsx scripts/gates/rr495-french-gate.mts --red=all    → each injected fault must turn the gate RED by its own rule
import { readFileSync } from "node:fs";
import { ITEMS as C1 } from "../seed/c1";
import { ITEMS as C2 } from "../seed/c2";
import { formatByKey, DALF_ORAL_SLOT_LABEL, officialSlotLabel } from "../../src/lib/rr483/official";
import { findExam } from "../../src/lib/french/exams";
import { estimateSkill } from "../../src/lib/french/scoring";

const DALF_ORALS = [
  "DALF C1 — Monologue suivi : culture et accessibilité", "DALF C1 — Monologue suivi : le travail et le sens",
  "DALF C1 — Monologue suivi : sobriété et liberté", "DALF C1 — Monologue suivi : la transparence",
  "DALF C2 — Exposé puis débat : l'art a-t-il des devoirs ?", "DALF C2 — Exposé puis débat : la place du numérique à l'école",
  "DALF C2 — Exposé puis débat : faut-il tout dire ?", "DALF C2 — Exposé puis débat : la ville de demain",
];
const FILES = {
  composer: "src/components/french/Composer.tsx", sim: "src/components/french/SpeakingSimulator.tsx", fmt: "src/components/french/OfficialFormat.tsx",
  speaking: "src/app/(app)/practice/speaking/page.tsx", pricing: "src/app/pricing/page.tsx", guide: "src/app/which-french-test/page.tsx",
  citizenship: "src/app/french-level-for-citizenship-2026/page.tsx", nclc: "src/app/nclc/page.tsx", account: "src/app/(app)/account/page.tsx",
} as const;
type Row = { title: string; payload: Record<string, unknown> };
type World = { rows: Row[]; f: Record<keyof typeof FILES, string>; c2Fact: string; c2Note: string; slot: (string | undefined)[] };

function load(): World {
  const rows = [...C1, ...C2].map((i) => ({ title: String(i.title), payload: JSON.parse(JSON.stringify(i.payload ?? {})) as Record<string, unknown> }));
  const f = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, readFileSync(p, "utf8").replace(/\r\n/g, "\n")])) as World["f"];
  const exam = findExam("dalf-c2")!;
  return { rows, f, c2Fact: exam.keyHonestFact, c2Note: estimateSkill(exam, "speaking", 0.1).note, slot: ["dalf-c1", "dalf-c2"].map((k) => formatByKey(k)!.speaking.tasks[0].slotLabel) };
}

function check(w: World): string[] {
  const bad: string[] = [];
  for (const t of DALF_ORALS) {
    const hit = w.rows.filter((r) => r.title === t);
    if (hit.length !== 1) { bad.push(`D1 ${hit.length} seed rows for "${t}"`); continue; }
    const p = hit[0].payload;
    if (p.prepSeconds !== 3600 || p.speakSeconds !== 1800) bad.push(`D1 "${t}" is ${p.prepSeconds}/${p.speakSeconds}, the official slot is 3600/1800`);
    if (p.timingKind !== undefined) bad.push(`D1 "${t}" still says timingKind=${String(p.timingKind)} on the official slot`);
    if (officialSlotLabel(t.startsWith("DALF C1") ? "dalf-c1" : "dalf-c2", p.prepSeconds as number, p.speakSeconds as number) !== DALF_ORAL_SLOT_LABEL) bad.push(`D1 "${t}" does not resolve to the official slot label`);
  }
  // GREEN 2 (21 Dec): EVERY DALF C1/C2 oral in the seed is on the official slot, not only the 8 above (31 rows).
  const allOrals = w.rows.filter((r) => /^DALF C[12] — /.test(r.title) && typeof r.payload.speakSeconds === "number");
  if (allOrals.length !== 31) bad.push(`D1 ${allOrals.length} DALF orals in the seed, expected 31`);
  for (const r of allOrals) if (r.payload.speakSeconds !== 1800 || r.payload.prepSeconds !== 3600 || r.payload.timingKind !== undefined) bad.push(`D1 "${r.title}" is ${String(r.payload.prepSeconds)}/${String(r.payload.speakSeconds)}/${String(r.payload.timingKind)}, not the official slot`);
  if (DALF_ORAL_SLOT_LABEL !== "whole oral slot with the examiners (official)") bad.push("D2 the slot label is not the owner's wording");
  if (w.slot.some((s) => s !== DALF_ORAL_SLOT_LABEL)) bad.push("D2 a DALF format has no slot label");
  if (!/officialSlotLabel\(examId, p\.prepSeconds, p\.speakSeconds\)[\s\S]{0,400}data-testid="official-slot"/.test(w.f.composer)) bad.push("D2 Composer does not show the official slot line");
  if (!/t\.slotLabel \?/.test(w.f.sim) || !/slotLabel: t\.slotLabel/.test(w.f.speaking)) bad.push("D2 the speaking timer does not name the slot");
  if (!/t\.slotLabel \? `, \$\{t\.slotLabel\}`/.test(w.f.fmt)) bad.push("D2 the format table does not name the slot");
  if (!/each \/50/.test(w.c2Fact) || !/10\/50/.test(w.c2Fact)) bad.push(`S1 DALF C2 fact: "${w.c2Fact}"`);
  if (!/each \/50/.test(w.c2Note) || /5\/25 floor/.test(w.c2Note)) bad.push(`S1 DALF C2 estimate note: "${w.c2Note}"`);
  if (!/\/50 per épreuve for DALF C2/.test(w.f.pricing)) bad.push("S1 pricing says /25 for all DALF");
  if (!/DALF C2<\/strong> — two combined épreuves[^<]*each \/50/.test(w.f.guide)) bad.push("S1 the guide says /25 for all DALF");
  if (!/<main className="mx-auto w-full min-w-0 max-w-3xl/.test(w.f.nclc)) bad.push("P1 /nclc main cannot shrink (overflow at 430 px)");
  if (/Best value/.test(w.f.pricing.replace(/\{\/\*[\s\S]*?\*\/\}/g, ""))) bad.push("P1 pricing shows Best value with one plan");
  if (/and your practice/.test(w.f.account)) bad.push("P1 /account duplicated words");
  for (const k of ["guide", "citizenship"] as const) if (/href="\/signup"/.test(w.f[k]) || !/<SignupCta /.test(w.f[k])) bad.push(`P1 ${k}: a bare /signup link (shown to signed-in learners)`);
  return bad;
}

const FAULTS: Record<string, [string, (w: World) => void]> = {
  "dalf-back-to-8min": ["D1", (w) => { const r = w.rows.find((x) => x.title === DALF_ORALS[0])!; r.payload = { ...r.payload, speakSeconds: 480, timingKind: "practice" }; }],
  "other-dalf-oral-back-to-10min": ["D1", (w) => { const r = w.rows.find((x) => x.title === "DALF C1 — Exposé à partir de documents : la mobilité")!; r.payload = { ...r.payload, speakSeconds: 600, timingKind: "practice" }; }],
  "dalf-label-kept": ["D1", (w) => { const r = w.rows.find((x) => x.title === DALF_ORALS[5])!; r.payload = { ...r.payload, timingKind: "practice" }; }],
  "composer-no-slot": ["D2", (w) => { w.f.composer = w.f.composer.replace('data-testid="official-slot"', 'data-testid="x"'); }],
  "format-no-slot": ["D2", (w) => { w.slot[1] = undefined; }],
  "c2-25": ["S1", (w) => { w.c2Fact = "/25 per skill, 50/100 pass with a 5/25 floor. Lifetime valid."; }],
  "pricing-25": ["S1", (w) => { w.f.pricing = w.f.pricing.replace("/50 per épreuve for DALF C2", ""); }],
  "nclc-overflow": ["P1", (w) => { w.f.nclc = w.f.nclc.replace("mx-auto w-full min-w-0 max-w-3xl", "mx-auto max-w-3xl"); }],
  "bare-signup": ["P1", (w) => { w.f.guide = w.f.guide + '\n<Link href="/signup">Practise free</Link>'; }],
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
  console.log(`RR-495 sabotage: ${ok}/${n} faults RED by their own rule`);
  process.exit(ok === n ? 0 : 1);
}
const bad = check(load());
if (bad.length) { console.error(`✗ RR-495 gate RED (${bad.length}):`); for (const b of bad) console.error(`  ${b}`); process.exit(1); }
console.log("✓ RR-495 gate GREEN: D1 all 31 DALF orals on the official 30:00 slot · D2 slot label on Composer, speaking timer, format table · S1 DALF C2 /50 ×2 · P1 /nclc 430 px, one-plan pricing, /account words, sign-in-aware CTAs");

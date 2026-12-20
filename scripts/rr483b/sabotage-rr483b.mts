// RR-483b · RED proof of the gate: inject one real fault at a time, run the gate, print its RED reason, restore the file.
//   npx tsx scripts/rr483b/sabotage-rr483b.mts
// Every replace must match exactly once (CRLF-safe: reads and writes the bytes as they are). Ends by proving every file restored.
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

type Fault = { name: string; file: string; from: string; to: string };
const F: Fault[] = [
  { name: "D1 detect: a browser without the API counts as supported", file: "src/lib/rr483b/dictation.ts", from: `return typeof c === "function" ? (c as RecognitionCtor) : null;`, to: `return (c ?? function () {}) as RecognitionCtor;` },
  { name: "D2 typing: Dictation starts as supported", file: "src/components/french/Dictation.tsx", from: `const [supported, setSupported] = useState(false);`, to: `const [supported, setSupported] = useState(true);` },
  { name: "D3 append: dictation replaces the learner's text", file: "src/lib/rr483b/dictation.ts", from: `  if (!add) return current;\n`, to: `  if (add) return add;\n` },
  { name: "D3 append: interim results are delivered", file: "src/lib/rr483b/dictation.ts", from: `if (r && r.isFinal && r[0]?.transcript)`, to: `if (r && r[0]?.transcript)` },
  { name: "D4 stop: stop leaves the recognition running", file: "src/lib/rr483b/dictation.ts", from: `      try { r.stop(); } catch { rec = null; }\n`, to: `` },
  { name: "D5 errors: a denied microphone keeps the button", file: "src/lib/rr483b/dictation.ts", from: `code === "not-allowed" || `, to: `` },
  { name: "D6 upload: dictation posts audio to a server", file: "src/components/french/Dictation.tsx", from: `      onText: (t) => append.current(t),`, to: `      onText: (t) => { append.current(t); void fetch("/api/french/stt", { method: "POST", body: t }); },` },
  { name: "D7 language: Canadian exams get fr-FR", file: "src/lib/rr483b/dictation.ts", from: `/canada|tefaq|quebec/i`, to: `/quebec/i` },
  { name: "P1 false label: an official TCF Tâche 1 row (60–120) labelled practice", file: "scripts/seed/a1.ts", from: `wordMin: 60, wordMax: 120 },`, to: `wordMin: 60, wordMax: 120, targetKind: "practice" },`, },
  { name: "P2 missing label: a DELF A1 15–30 row loses its label", file: "scripts/seed/a1.ts", from: `wordMin: 15, wordMax: 30, targetKind: "practice" },`, to: `wordMin: 15, wordMax: 30 },` },
  { name: "P3 prompt: a labelled synthèse prints (200–240 mots) again", file: "scripts/seed/c1.ts", from: `(AlmiFrench practice target: 200–240 words, not an official limit)`, to: `(200–240 mots)` },
  { name: "P4 UI: Composer drops the practice mark", file: "src/components/french/Composer.tsx", from: `, marked: p.targetKind === "practice"`, to: `` },
];

const originals = new Map<string, string>();
let red = 0;
for (const f of F) {
  const before = readFileSync(f.file, "utf8");
  if (!originals.has(f.file)) originals.set(f.file, before);
  const n = before.split(f.from).length - 1;
  if (n < 1) { console.log(`SKIPPED (pattern not found): ${f.name}`); continue; }
  // only the FIRST occurrence: one fault, one place
  writeFileSync(f.file, before.replace(f.from, f.to));
  const p = spawnSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/gates/rr483b-french-gate.mts"], { encoding: "utf8", windowsHide: true });
  writeFileSync(f.file, before);
  const reasons = (p.stderr ?? "").split("\n").filter((l) => /^\s{2}[PD]\d/.test(l)).map((l) => l.trim());
  if (p.status !== 0) red++;
  console.log(`${p.status !== 0 ? "RED " : "NOT RED"} ${f.name}\n      → ${reasons.slice(0, 2).join("\n      → ") || "(no reason line)"}`);
}
let restored = true;
for (const [file, s] of originals) if (readFileSync(file, "utf8") !== s) { restored = false; console.log(`NOT RESTORED: ${file}`); }
console.log(`${red}/${F.length} faults RED · files restored: ${restored ? "yes" : "NO"}`);
process.exit(red === F.length && restored ? 0 : 1);

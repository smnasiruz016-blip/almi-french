// RR-423 G5 · writes scripts/rr423/_work/jobs.json for render_audio.py and the transcription (one entry per distinct clip file).
//   npx tsx scripts/rr423/write-jobs.mts
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { audioJobs, WORK } from "./jobs";

const jobs = audioJobs();
const seen = new Set<string>();
const out: { key: string; file: string; lines: { text: string; voice: string; pitch: string | null }[] }[] = [];
for (const j of jobs) {
  if (seen.has(j.clip.id)) continue;
  seen.add(j.clip.id);
  out.push({ key: j.clip.id, file: j.file, lines: j.clip.lines.map((l) => { const [voice, pitch] = l.voice.split("@"); return { text: l.text, voice, pitch: pitch ?? null }; }) });
}
mkdirSync(WORK, { recursive: true });
writeFileSync(join(WORK, "jobs.json"), JSON.stringify(out, null, 1));
const by = (s: string) => jobs.filter((j) => j.source === s).length;
const chars = out.reduce((n, j) => n + j.lines.reduce((m, l) => m + l.text.length, 0), 0);
console.log(`clips needed: ${jobs.length} (${by("test")} test, ${by("c2")} C2, ${by("live")} live) · distinct files ${out.length} · lines ${out.reduce((n, j) => n + j.lines.length, 0)} · characters ${chars}`);
const sp = jobs.flatMap((j) => j.clip.speakers.map((s) => ({ ...s, key: j.key })));
const g: Record<string, number> = {};
for (const s of sp) g[s.genderBy] = (g[s.genderBy] ?? 0) + 1;
console.log(`speakers ${sp.length}; gender by ${JSON.stringify(g)}; clips with a pitch-shifted extra voice: ${jobs.filter((j) => j.clip.lines.some((l) => l.voice.includes("@"))).length}`);
console.log(`voices used: ${[...new Set(jobs.flatMap((j) => j.clip.lines.map((l) => l.voice)))].sort().join(", ")}`);
const rule = [...new Set(sp.filter((s) => s.genderBy === "rule").map((s) => s.label))];
console.log(`labels whose gender came from the rule (${rule.length}): ${rule.join(", ")}`);

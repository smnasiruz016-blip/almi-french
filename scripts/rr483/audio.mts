// RR-483 · the 2026 mocks' audio, pre-rendered ONCE with free Edge voices (no key, no account, no cost, no runtime TTS).
//   npx tsx scripts/rr483/audio.mts jobs        → scripts/rr483/_work/jobs.json (every CO recording, as the pack tags its voices,
//                                                 and every EO examiner prompt, fr-CA) for scripts/rr423/render_audio.py
//   python -I scripts/rr423/render_audio.py scripts/rr483/_work/jobs.json --par 6
//   python -I scripts/rr483/transcribe_part.py scripts/rr483/_work/jobs.json K N   (offline faster-whisper, the listen check's ear)
//   npx tsx scripts/rr483/audio.mts manifest    → src/content/rr483-audio/manifest.json (a clip is served only when listen.ok)
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { PACK, rowsFor, examinerLines } from "../../src/lib/rr483/bank";
import { clipOfLines } from "../../src/lib/rr423/clip-for-item";
import { spokenText } from "../../src/lib/rr423/audio";
import { judgeClip, LISTEN_MAX_GAP, LISTEN_MIN_RECALL } from "../../src/lib/rr423/listen-check";
import type { TestPayload } from "../../src/lib/rr423/content";

const ROOT = process.cwd();
const WORK = join(ROOT, "scripts", "rr483", "_work");
const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");

export type Job = { key: string; source: "co" | "examiner"; clip: ReturnType<typeof clipOfLines>; file: string };
export function audioJobs(): Job[] {
  const out: Job[] = [];
  for (const m of PACK.mocks) {
    for (const r of rowsFor(m)) {
      if (r.skill !== "COMPREHENSION_ORALE") continue;
      const p = r.payload as TestPayload;
      p.teile[0].texts.forEach((x, i) => {
        const clip = clipOfLines(x.lines!);
        out.push({ key: `${m.mock_id}-co-d${i + 1}`, source: "co", clip, file: join(ROOT, "public", "audio", "french", `${clip.id}.mp3`) });
      });
    }
    for (const t of m.sections.EO.tasks) {
      const clip = clipOfLines(examinerLines(m, t));
      out.push({ key: `${t.task_id}-examiner`, source: "examiner", clip, file: join(ROOT, "public", "audio", "french", `${clip.id}.mp3`) });
    }
  }
  return out;
}

const cmd = process.argv[2];
if (cmd === "jobs") {
  const jobs = audioJobs();
  const seen = new Set<string>();
  const out = jobs.filter((j) => (seen.has(j.clip.id) ? false : (seen.add(j.clip.id), true))).map((j) => ({ key: j.clip.id, file: j.file, lines: j.clip.lines.map((l) => ({ text: l.text, voice: l.voice, pitch: null })) }));
  mkdirSync(WORK, { recursive: true });
  writeFileSync(join(WORK, "jobs.json"), JSON.stringify(out, null, 1));
  const voices: Record<string, number> = {};
  for (const j of jobs) for (const l of j.clip.lines) voices[l.voice] = (voices[l.voice] ?? 0) + 1;
  console.log(`clips ${jobs.length} (${jobs.filter((j) => j.source === "co").length} CO, ${jobs.filter((j) => j.source === "examiner").length} examiner) · distinct ${out.length} · lines per voice ${JSON.stringify(voices)}`);
} else if (cmd === "manifest") {
  const read = (f: string) => (existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as { model: string; clips: Record<string, string> }) : { model: "", clips: {} as Record<string, string> });
  const ear = read(join(ROOT, "scripts", "rr483", "transcripts.json"));
  const rendered = JSON.parse(readFileSync(join(WORK, "rendered.json"), "utf8")) as Record<string, { durationSec: number }>;
  const manifest: Record<string, unknown> = {};
  const fails: string[] = [];
  for (const j of audioJobs()) {
    const text = spokenText(j.clip.lines);
    if (!existsSync(j.file)) { fails.push(`${j.key}: no file`); continue; }
    const heard = ear.clips[j.clip.id];
    const r = heard !== undefined ? judgeClip(text, heard) : { ok: false, recall: 0, longestGap: 0 };
    if (!r.ok) fails.push(`${j.key} (${j.clip.id}): recall ${r.recall}, gap ${r.longestGap}${heard === undefined ? " (not transcribed)" : ""}`);
    const buf = readFileSync(j.file);
    manifest[j.clip.id] = {
      file: relative(join(ROOT, "public"), j.file).split("\\").join("/"), sha256: sha(buf), bytes: statSync(j.file).size,
      durationSec: Math.max(1, Math.round(rendered[j.clip.id]?.durationSec ?? 0)), textSha256: sha(text),
      voices: [...new Set(j.clip.lines.map((l) => l.voice))], listen: { ok: r.ok, recall: r.recall },
    };
  }
  const sorted = Object.fromEntries(Object.keys(manifest).sort().map((k) => [k, manifest[k]]));
  writeFileSync(join(ROOT, "src", "content", "rr483-audio", "manifest.json"), JSON.stringify(sorted, null, 1) + "\n");
  console.log(`listen check (${ear.model || "no ear"}; min recall ${LISTEN_MIN_RECALL}, max gap ${LISTEN_MAX_GAP}): ${Object.keys(sorted).length - fails.length}/${Object.keys(sorted).length} pass`);
  for (const f of fails) console.log(`  FAIL ${f}`);
} else {
  console.log("usage: audio.mts jobs | manifest");
}

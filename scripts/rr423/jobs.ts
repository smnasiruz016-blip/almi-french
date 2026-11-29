// RR-423 G5 · every Compréhension-orale clip the product needs: the CO texts of the 35 new CO tests (fr-CA for TCF/TEF, fr-FR for
// DELF/DALF), the 2 DALF C2 recordings of the C2 pack (fr-FR), and the 96 live listening items of scripts/seed/a1–c2.ts (paid
// on-demand OpenAI TTS until RR-423; fr-FR, since they serve every door). Pure: builds the list; writes nothing.
import { join } from "node:path";
import { allTests } from "../../src/lib/rr423/content";
import { c2RecordingScripts } from "../../src/lib/rr423/c2";
import { testTextContext } from "../../src/lib/rr423/context";
import { c2ClipKey, clipForLive, clipForScript, liveKey, testClipKey, type Clip } from "../../src/lib/rr423/audio";
import { ITEMS as A1 } from "../seed/a1";
import { ITEMS as A2 } from "../seed/a2";
import { ITEMS as B1 } from "../seed/b1";
import { ITEMS as B2 } from "../seed/b2";
import { ITEMS as C1 } from "../seed/c1";
import { ITEMS as C2 } from "../seed/c2";

export const ROOT = process.cwd();
export const AUDIO_DIR = join(ROOT, "public", "audio", "french");
export const WORK = join(ROOT, "scripts", "rr423", "_work");

export type Job = { key: string; source: "test" | "c2" | "live"; clip: Clip; file: string };

export const c2Scripts = c2RecordingScripts;
export const LIVE = [...A1, ...A2, ...B1, ...B2, ...C1, ...C2].filter((i) => i.skill === "COMPREHENSION_ORALE");

export function audioJobs(): Job[] {
  const jobs: Job[] = [];
  for (const r of allTests()) {
    if (r.module !== "co") continue;
    r.test.modules.co.teile.forEach((t, ti) =>
      t.texts.forEach((x, xi) => {
        const key = testClipKey(r.exam.key, r.test.n, ti + 1, xi);
        const clip = clipForScript(x.body, testTextContext(t, x), r.exam.accent, key);
        jobs.push({ key, source: "test", clip, file: join(AUDIO_DIR, `${clip.id}.mp3`) });
      }),
    );
  }
  c2Scripts().forEach((s, i) => {
    const key = c2ClipKey(i + 1);
    const clip = clipForScript(s, s, "fr-FR", key);
    jobs.push({ key, source: "c2", clip, file: join(AUDIO_DIR, `${clip.id}.mp3`) });
  });
  for (const it of LIVE) {
    const p = it.payload as { audioScript: string; speakers?: { role: string; voice: string }[] };
    const key = liveKey(String(it.level), it.title);
    const clip = clipForLive(p.audioScript, p.speakers ?? [], key);
    jobs.push({ key, source: "live", clip, file: join(AUDIO_DIR, `${clip.id}.mp3`) });
  }
  return jobs;
}

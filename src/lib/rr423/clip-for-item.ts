/**
 * RR-423 G5 · which pre-rendered clip an item (or one CO text of a whole test, or a DALF C2 recording) plays. The clip is worked out
 * from the item's OWN script exactly as it was rendered, so a script that changed after rendering finds no clip and is never served
 * an old one. A clip is served only when the manifest holds it AND its listen check passed; otherwise the learner sees "Audio
 * unavailable". Nothing here calls any service.
 */
import { clipForLive, clipForScript, clipIdOf, clipUrl, liveKey, testClipKey, c2ClipKey, type Clip } from "./audio";
import { isFrTest } from "./format";
import { EXAMS } from "./content";
import manifest from "@/content/rr423-audio/manifest.json";
import manifest483 from "@/content/rr483-audio/manifest.json";

export type ManifestEntry = { file: string; sha256: string; bytes: number; durationSec: number; textSha256: string; voices: string[]; listen: { ok: boolean; recall: number } };
// RR-483: the 2026 mocks' clips (and the EO examiner prompts) have their own manifest, merged here.
export const MANIFEST = { ...(manifest as unknown as Record<string, ManifestEntry>), ...(manifest483 as unknown as Record<string, ManifestEntry>) };

import { testTextContext } from "./context";
export { testTextContext };

type ItemLike = { level: string; title: string; payload: unknown };

/** the clip an item plays (for a whole test: part `teil`, text `text`), or null when it has no such script */
export function clipFor(item: ItemLike, teil?: number, text?: number): Clip | null {
  const p = item.payload;
  if (isFrTest(p)) {
    if (p.module !== "co" || !teil || text === undefined || !Number.isInteger(teil) || !Number.isInteger(text)) return null;
    const t = p.teile[teil - 1];
    const x = t?.texts[text];
    const exam = EXAMS.find((e) => e.key === p.exam);
    if (!t || !x || !exam) return null;
    // RR-483: a mock recording carries its own cast (one Edge voice per line, as the pack tags it)
    if (x.lines?.length) return clipOfLines(x.lines);
    return clipForScript(x.body, testTextContext(t, x), exam.accent, testClipKey(p.exam, p.test, teil, text));
  }
  const q = p as { audioScript?: unknown; speakers?: { role: string; voice: string }[] };
  if (typeof q?.audioScript !== "string" || !q.audioScript.trim()) return null;
  return clipForLive(q.audioScript, q.speakers ?? [], liveKey(item.level, item.title));
}

/** RR-483 · a clip made from explicit lines (voice + text): its id is the hash of the lines, exactly like every other clip */
export function clipOfLines(lines: { voice: string; text: string }[]): Clip {
  const l = lines.map((x) => ({ voice: x.voice, text: x.text }));
  return { id: clipIdOf(l), lines: l, speakers: [] };
}

/** a DALF C2 recording of the pack (its script, as the pack quotes it) */
export const c2Clip = (n: number, script: string): Clip => clipForScript(script, script, "fr-FR", c2ClipKey(n));

/** the URL of a CHECKED clip, or null (no clip, or its listen check failed) */
export function servedUrl(clip: Clip | null, m: Record<string, ManifestEntry> = MANIFEST): string | null {
  if (!clip) return null;
  const e = m[clip.id];
  return e && e.listen.ok ? clipUrl(clip.id) : null;
}

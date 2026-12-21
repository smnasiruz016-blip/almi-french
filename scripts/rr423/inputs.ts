// RR-423 · the shipped inputs, copied byte for byte from C:\Projects\_handoffs\factory\AlmiFrench, and their pinned md5 (the JSON and
// the pack .md from the RR-423 command; the Source of Truth as measured on 29 Nov 2026). Anything that differs is a STOP, never a fix.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const INPUT_DIR = join(process.cwd(), "src", "content", "rr423");
export const PINNED: Record<string, string> = {
  // RR-495 owner GREEN 2 (21 Dec 2026): 4 DELF A1 CE instruction lines now name their document (t1 p2 ludothèque, t2 p2 école,
  // t3 p2 recette, t3 p3 échange de langues), here and in production (scripts/rr495/apply-green-2.mts). Only those 4 lines differ
  // from the factory copy (factory md5 302112f4… / 495eba16…).
  "almifrench_content_v1.json": "8430ff9ba7785dfbbfd42a4961efbc9c",
  "AlmiFrench_Pack_v1.md": "b0f6d4f843c55b628a0765ba31dce4c0",
  "AlmiFrench_SourceOfTruth_2026-11-29.md": "1ea25a9f072ca9290593126e7872995a",
};
export const md5 = (b: Buffer | string) => createHash("md5").update(b).digest("hex");

export function md5Problems(dir = INPUT_DIR): string[] {
  const out: string[] = [];
  for (const [name, pin] of Object.entries(PINNED)) {
    const f = join(dir, name);
    if (!existsSync(f)) { out.push(`${name}: missing`); continue; }
    const got = md5(readFileSync(f));
    if (got !== pin) out.push(`${name}: md5 ${got}, pinned ${pin}`);
  }
  // every wip source file the JSON lists, when the factory folder is on this computer (the owner's machine; not in CI)
  return out;
}

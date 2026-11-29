// RR-423 · the shipped inputs, copied byte for byte from C:\Projects\_handoffs\factory\AlmiFrench, and their pinned md5 (the JSON and
// the pack .md from the RR-423 command; the Source of Truth as measured on 29 Nov 2026). Anything that differs is a STOP, never a fix.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const INPUT_DIR = join(process.cwd(), "src", "content", "rr423");
export const PINNED: Record<string, string> = {
  "almifrench_content_v1.json": "302112f4540fbd3229c08dfb2000fc48",
  "AlmiFrench_Pack_v1.md": "495eba169d2b3a3b32d6ba8edf0d9e1e",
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

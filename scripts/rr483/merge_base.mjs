// RR-483 · merge the second-pass transcripts (faster-whisper base, greedy) into scripts/rr483/transcripts.json, recording which
// ear heard each clip. The first pass (faster-whisper small, beam 5) ran too slowly on a shared machine; the base pass covers the
// rest. A clip the base ear fails is re-heard with small before it can count as a failure (see the RR-483 report).
//   node scripts/rr483/merge_base.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MAIN = join("scripts", "rr483", "transcripts.json");
const main = existsSync(MAIN) ? JSON.parse(readFileSync(MAIN, "utf8")) : { model: "faster-whisper small", clips: {} };
const ears = main.ears ?? Object.fromEntries(Object.keys(main.clips).map((k) => [k, "small (beam 5)"]));
let added = 0;
for (let k = 0; k < 8; k++) {
  const p = join("scripts", "rr483", "_work", `transcripts.base${k}.json`);
  if (!existsSync(p)) continue;
  for (const [id, text] of Object.entries(JSON.parse(readFileSync(p, "utf8")).clips)) {
    if (ears[id] === "small (beam 5)") continue; // the small ear wins where both heard it
    main.clips[id] = text;
    ears[id] = "base (greedy)";
    added++;
  }
}
const n = (m) => Object.values(ears).filter((e) => e === m).length;
main.model = `faster-whisper small (beam 5) ×${n("small (beam 5)")}, base (greedy) ×${n("base (greedy)")}`;
main.clips = Object.fromEntries(Object.keys(main.clips).sort().map((k) => [k, main.clips[k]]));
main.ears = Object.fromEntries(Object.keys(ears).sort().map((k) => [k, ears[k]]));
writeFileSync(MAIN, JSON.stringify(main, null, 1) + "\n");
console.log(`merged ${added} base clips · ${main.model}`);

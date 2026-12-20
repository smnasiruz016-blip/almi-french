// RR-483 · merge the small-model re-hearing (rehear_small.py) into scripts/rr483/transcripts.json: the second ear replaces the
// base ear's transcript for those clips, and the clip's ear is recorded. A clip that still fails stays unserved (its CO row is
// written INACTIVE) until it is re-rendered.
//   node scripts/rr483/merge_rehear.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MAIN = join("scripts", "rr483", "transcripts.json");
const main = JSON.parse(readFileSync(MAIN, "utf8"));
let n = 0;
for (let k = 0; k < 8; k++) {
  const p = join("scripts", "rr483", "_work", `rehear.part${k}.json`);
  if (!existsSync(p)) continue;
  for (const [id, text] of Object.entries(JSON.parse(readFileSync(p, "utf8")).clips)) {
    main.clips[id] = text;
    main.ears[id] = "small (beam 5, second ear)";
    n++;
  }
}
const count = (m) => Object.values(main.ears).filter((e) => e === m).length;
main.model = `faster-whisper small (beam 5) ×${count("small (beam 5)")}, base (greedy) ×${count("base (greedy)")}, small second ear ×${count("small (beam 5, second ear)")}`;
writeFileSync(MAIN, JSON.stringify(main, null, 1) + "\n");
console.log(`re-heard ${n} clips · ${main.model}`);

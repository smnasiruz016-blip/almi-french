// RR-483b · local, read-only: compare the seed sources' expression rows with an export of the live rows (by level|skill|title),
// by parsed content (prompt + payload). Proves the source fix equals what the DB now holds.
//   npx tsx scripts/rr483b/compare-seed-live.mts <expr-live.json>
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { ITEMS as A1 } from "../seed/a1";
import { ITEMS as A2 } from "../seed/a2";
import { ITEMS as B1 } from "../seed/b1";
import { ITEMS as B2 } from "../seed/b2";
import { ITEMS as C1 } from "../seed/c1";
import { ITEMS as C2 } from "../seed/c2";

type L = { id: string; level: string; skill: string; title: string; prompt: string; active: boolean; payload: Record<string, unknown> };
const live: L[] = JSON.parse(readFileSync(process.argv[2], "utf8"));
const byKey = new Map(live.filter((r) => r.active).map((r) => [`${r.level}|${r.skill}|${r.title}`, r]));
let same = 0, diff = 0, missing = 0, labelled = 0;
for (const i of [...A1, ...A2, ...B1, ...B2, ...C1, ...C2]) {
  if (!String(i.skill).startsWith("EXPRESSION")) continue;
  const l = byKey.get(`${i.level}|${i.skill}|${i.title}`);
  if (!l) { missing++; continue; }
  const p = JSON.parse(JSON.stringify(i.payload));
  if (p.targetKind || p.timingKind) labelled++;
  if (l.prompt === i.prompt && isDeepStrictEqual(l.payload, p)) same++;
  else {
    diff++;
    if (process.argv.includes("--show")) {
      const keys = [...new Set([...Object.keys(p), ...Object.keys(l.payload ?? {})])].filter((k) => !isDeepStrictEqual(p[k], (l.payload ?? {})[k]));
      if (process.argv.includes("--values")) console.log(`VAL ${i.level} ${i.examFamily} ${String(i.skill).slice(11, 13)} seed ${p.wordMin ?? p.prepSeconds}/${p.wordMax ?? p.speakSeconds} live ${l.payload.wordMin ?? l.payload.prepSeconds}/${l.payload.wordMax ?? l.payload.speakSeconds} ${p.targetKind ?? p.timingKind ?? ""}`);
      console.log(`DIFF ${l.id} ${i.level} ${i.examFamily} ${i.title} | prompt ${l.prompt === i.prompt ? "same" : "differs"} | payload keys differ: ${keys.join(",")} | seed marks ${p.targetKind ?? ""}${p.timingKind ?? ""} live marks ${l.payload?.targetKind ?? ""}${l.payload?.timingKind ?? ""}`);
    }
  }
}
console.log(`seed expression rows vs live: equal ${same} · differ ${diff} · not live-active ${missing} · labelled in the seed ${labelled}`);

// RR-483 · near-duplicate check of the pack against itself and against the live bank export (read-only, no database).
//   npx tsx scripts/rr483/dupes.mts <live-export.json>
// A document or task is a near-duplicate when its normalised text equals another's, or when its word 5-gram overlap
// (Jaccard) is ≥ 0.6. Exact twins inside the pack and against live rows are listed.
import { readFileSync } from "node:fs";
import { allRows } from "../../src/lib/rr483/bank";
import type { TestPayload } from "../../src/lib/rr423/content";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const grams = (s: string, n = 5) => { const w = norm(s).split(" "); const g = new Set<string>(); for (let i = 0; i + n <= w.length; i++) g.add(w.slice(i, i + n).join(" ")); return g; };
const jac = (a: Set<string>, b: Set<string>) => { if (!a.size || !b.size) return 0; let i = 0; for (const x of a) if (b.has(x)) i++; return i / (a.size + b.size - i); };

type Unit = { who: string; text: string };
function unitsOfPayload(who: string, p: unknown): Unit[] {
  const q = p as Record<string, unknown>;
  if (q && (q as { format?: string }).format === "almifrench-test-v1") {
    const t = q as unknown as TestPayload;
    return t.teile.flatMap((te, ti) => [...te.texts.map((x, i) => ({ who: `${who} t${ti + 1} text${i + 1}`, text: x.body })), ...te.items.map((it) => ({ who: `${who} ${it.id}`, text: it.stem + " " + (it.options ?? []).map((o) => o.text).join(" ") }))]);
  }
  const parts = ["audioScript", "situation", "instruction", "taskPrompt"].map((k) => q?.[k]).filter((x): x is string => typeof x === "string");
  const passages = Array.isArray(q?.passages) ? (q.passages as { body: string }[]).map((x) => x.body) : [];
  return [...parts, ...passages].map((text, i) => ({ who: `${who} #${i}`, text }));
}

const mine = allRows().flatMap((r) => unitsOfPayload(r.id, r.payload));
const live = (JSON.parse(readFileSync(process.argv[2], "utf8")) as { id: string; payload: unknown }[]).flatMap((r) => unitsOfPayload(r.id, r.payload));
const docs = (u: Unit[]) => u.filter((x) => norm(x.text).split(" ").length >= 12);
const M = docs(mine).map((u) => ({ ...u, g: grams(u.text), n: norm(u.text) }));
const L = docs(live).map((u) => ({ ...u, g: grams(u.text), n: norm(u.text) }));
let inPack = 0, vsLive = 0;
for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) {
  const s = M[i].n === M[j].n ? 1 : jac(M[i].g, M[j].g);
  if (s >= 0.6) { inPack++; console.log(`PACK~PACK ${s.toFixed(2)} ${M[i].who} | ${M[j].who}`); }
}
for (const a of M) for (const b of L) {
  const s = a.n === b.n ? 1 : jac(a.g, b.g);
  if (s >= 0.6) { vsLive++; console.log(`PACK~LIVE ${s.toFixed(2)} ${a.who} | ${b.who}`); }
}
console.log(`units: pack ${M.length}, live ${L.length}; near-duplicates inside the pack ${inPack}; against live ${vsLive}`);

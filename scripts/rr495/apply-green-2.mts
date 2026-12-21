// RR-495 · owner GREEN 2 (21 Dec 2026): (1) the other 23 active DALF C1/C2 orals go from the practice timing (3600 s / 600 s,
// "practice") to the official slot (3600 s preparation, then 1800 s with the examiners; no practice label), like the 8 of GREEN 1;
// (2) the 4 DELF A1 CE instruction lines (payload.teile[n].anweisung) that did not match their document now name it.
// The seed (scripts/seed/c1.ts, c2.ts) and the source (src/content/rr423/*) say the same since this commit.
// The write REFUSES unless the rows to change are exactly these 23 + 3 rows, and nothing else in the database moves.
//   dry run (default):  node run-apply-fr.mjs almi-french <wt> scripts/rr495/apply-green-2.mts
//   write:              … --write --yes-update --rollback=<before-image.json>
import { createHash } from "node:crypto";
import { writeFileSync, existsSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma443, TX_LIMITS } from "../rr423/db-443";
import { relabel } from "../../src/lib/rr483c/official-targets";

export const DALF_ORAL_IDS = [
  "cmqztjoqy008gqojca00109on", "cmqztjp49008iqojclmcai4f9", "cmqztjph5008kqojc166euvmq", "cmqztk0hg00a8qojceicmtirf",
  "cmqztk0nx00a9qojcfy3gvg1c", "cmqztk2mr00akqojct3341u85", "cmrvkr1vh0090jcg3getwkmuu", "cmrvkr1vm0091jcg315q5072n",
  "cmrvkr1vs0092jcg31ld551vd", "cmrvkr1vy0093jcg3wuyvnnsi", "cmrvkr1w20094jcg3kh16m1nx", "cmrvkr1w80095jcg3xkym64g7",
  "cmrvkr1wc0096jcg3vanzujlu", "cmrvkr1wi0097jcg3tvaaniqu", "cmrvkr27900amjcg3mj9ajgyt", "cmrvkr27f00anjcg372kg9hxh",
  "cmrvkr27k00aojcg38eny8xry", "cmrvkr27p00apjcg310kyr661", "cmrvkr27v00aqjcg3a8tlvus9", "cmrvkr28000arjcg3q7h4awie",
  "cmrvkr28600asjcg3itlizths", "cmrvkr28b00atjcg368f8wiqt", "cmrvkr28g00aujcg3bplc8e3v",
];
export const A1_LINES: { id: string; teil: number; from: string; to: string }[] = [
  { id: "rr423-delf-a1-t1-ce", teil: 1, from: "Vous habitez en France. Vous lisez cette affiche dans votre immeuble. Cochez la bonne réponse.", to: "Vous habitez en France. Vous lisez cette affiche à la ludothèque de votre quartier. Cochez la bonne réponse." },
  { id: "rr423-delf-a1-t2-ce", teil: 1, from: "Vous lisez cette affiche à la bibliothèque. Cochez la bonne réponse.", to: "Vous lisez cette affiche à l'école. Cochez la bonne réponse." },
  { id: "rr423-delf-a1-t3-ce", teil: 1, from: "Vous êtes au restaurant. Vous lisez le menu. Cochez la bonne réponse.", to: "Vous voulez faire des crêpes. Vous lisez cette recette. Cochez la bonne réponse." },
  { id: "rr423-delf-a1-t3-ce", teil: 2, from: "Vous cherchez un logement. Vous lisez cette annonce. Cochez la bonne réponse.", to: "Vous voulez pratiquer une langue. Vous lisez cette annonce. Cochez la bonne réponse." },
];

type Row = { id: string; level: string; skill: string; examFamily: string | null; title: string; prompt: string; active: boolean; payload: Record<string, unknown> };
type Change = { row: Row; payload: Record<string, unknown>; what: string };
const SELECT = { id: true, level: true, skill: true, examFamily: true, title: true, prompt: true, active: true, payload: true } as const;
const ALL_IDS = [...DALF_ORAL_IDS, ...new Set(A1_LINES.map((l) => l.id))];

async function plan(db: Pick<PrismaClient, "frenchItem">) {
  const rows = (await db.frenchItem.findMany({ where: { id: { in: ALL_IDS } }, select: SELECT, orderBy: { id: "asc" } })) as unknown as Row[];
  const byId = new Map(rows.map((r) => [r.id, r]));
  const problems: string[] = [], changes: Change[] = [], already: string[] = [];
  for (const id of DALF_ORAL_IDS) {
    const r = byId.get(id);
    if (!r) { problems.push(`${id}: missing`); continue; }
    if (!r.active || r.skill !== "EXPRESSION_ORALE" || r.examFamily !== "DELF_DALF" || !/^DALF C[12] — /.test(r.title) || !/^C[12]$/.test(r.level)) { problems.push(`${id}: not an active DALF C1/C2 oral (${r.level} ${r.skill} ${r.examFamily} ${r.title})`); continue; }
    const p = r.payload;
    if (p.prepSeconds === 3600 && p.speakSeconds === 1800 && p.timingKind === undefined) { already.push(id); continue; }
    if (p.prepSeconds !== 3600 || p.speakSeconds !== 600 || p.timingKind !== "practice") { problems.push(`${id}: unexpected timing ${p.prepSeconds}/${p.speakSeconds}/${String(p.timingKind)}`); continue; }
    const n: Record<string, unknown> = { ...p, speakSeconds: 1800 };
    delete n.timingKind;
    if (!isDeepStrictEqual(relabel(r, n), n)) { problems.push(`${id}: 3600/1800 is not official for ${r.level} by official.ts`); continue; }
    changes.push({ row: r, payload: n, what: "prep 3600 s / speak 600 s [practice] → prep 3600 s / speak 1800 s (official slot)" });
  }
  for (const id of new Set(A1_LINES.map((l) => l.id))) {
    const r = byId.get(id);
    if (!r) { problems.push(`${id}: missing`); continue; }
    const p = structuredClone(r.payload) as { teile?: { anweisung?: string }[] };
    const lines = A1_LINES.filter((l) => l.id === id);
    let todo = 0, done = 0;
    for (const l of lines) {
      const a = p.teile?.[l.teil]?.anweisung;
      if (a === l.to) done++;
      else if (a === l.from) { p.teile![l.teil].anweisung = l.to; todo++; }
      else problems.push(`${id} teil ${l.teil}: unexpected line "${a}"`);
    }
    if (todo) changes.push({ row: r, payload: p as Record<string, unknown>, what: lines.map((l) => `teil ${l.teil}: "${l.from}" → "${l.to}"`).join(" ; ") });
    else if (done === lines.length) already.push(id);
  }
  return { changes, already, problems };
}

const md5 = (s: string) => createHash("md5").update(s).digest("hex");
async function othersFingerprint(db: PrismaClient, ids: string[]) {
  const q = async (s: Prisma.Sql) => ((await db.$queryRaw<{ n: bigint; h: string | null }[]>(s))[0]);
  const f = {
    "FrenchItem (all but the rows to change)": await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || active::text || '|' || title || '|' || prompt || '|' || md5(payload::text), ',' ORDER BY id)) AS h FROM "FrenchItem" WHERE NOT (id = ANY(${ids}::text[]))`),
    "FrenchItem (the rows to change: all but payload)": await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || active::text || '|' || title || '|' || prompt, ',' ORDER BY id)) AS h FROM "FrenchItem" WHERE id = ANY(${ids}::text[])`),
    FrenchAttempt: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || status::text || '|' || "updatedAt"::text, ',' ORDER BY id)) AS h FROM "FrenchAttempt"`),
    FrenchSession: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || status::text || '|' || "updatedAt"::text, ',' ORDER BY id)) AS h FROM "FrenchSession"`),
    User: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || coalesce("subscriptionStatus", '') || '|' || "subscriptionTier"::text, ',' ORDER BY id)) AS h FROM "User"`),
  };
  return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, `${String(v.n)} rows · ${v.h ?? "(empty)"}`]));
}

async function main(db: PrismaClient): Promise<number> {
  const p = await plan(db);
  console.log("RR-495 GREEN 2: 23 DALF orals → official slot + 4 DELF A1 CE instruction lines (a dry run writes nothing) · migration: none");
  for (const pr of p.problems) console.log(`  PROBLEM ${pr}`);
  for (const c of p.changes) console.log(`  ${c.row.id} | ${c.row.title} | ${c.what}`);
  console.log(`to change: ${p.changes.length} rows · already done: ${p.already.length} · problems: ${p.problems.length} · created/deleted/deactivated: 0`);
  if (p.problems.length) { console.log("STOP: the live rows are not what the GREEN described."); return 1; }
  if (p.changes.length + p.already.length !== 26) { console.log(`STOP: expected 26 rows (23 orals + 3 A1 tests), got ${p.changes.length + p.already.length}.`); return 1; }
  if (!process.argv.includes("--write")) { console.log("DRY RUN: nothing written."); return 0; }
  if (!process.argv.includes("--yes-update")) { console.log("NOT WRITTEN: the write needs both --write and --yes-update."); return 1; }
  if (!p.changes.length) { console.log("NOTHING TO WRITE: all 26 rows are already done."); return 0; }
  const rb = process.argv.find((a) => a.startsWith("--rollback="))?.slice("--rollback=".length);
  if (!rb) { console.log("NOT WRITTEN: give --rollback=<file> for the before-image."); return 1; }
  if (existsSync(rb)) { console.log(`NOT WRITTEN: ${rb} already exists (never overwrite a before-image).`); return 1; }
  const image = p.changes.map((c) => ({ id: c.row.id, title: c.row.title, prompt: c.row.prompt, payload: c.row.payload }));
  writeFileSync(rb, JSON.stringify({ what: "RR-495 GREEN 2 (23 DALF orals + 4 A1 CE lines): before-image (restore payload by id)", savedAt: new Date().toISOString(), rows: image }, null, 1));
  console.log(`before-image saved: ${image.length} rows → ${rb} (md5 ${md5(JSON.stringify(image))})`);
  const ids = p.changes.map((c) => c.row.id);
  let before: Record<string, string> = {}, after: Record<string, string> = {};
  await db.$transaction(async (tx) => {
    const t = tx as unknown as PrismaClient;
    before = await othersFingerprint(t, ids);
    const again = await plan(t);
    const want = new Map(p.changes.map((c) => [c.row.id, c]));
    if (again.problems.length || again.changes.length !== p.changes.length || again.changes.some((c) => !want.has(c.row.id) || !isDeepStrictEqual(c.row.payload, want.get(c.row.id)!.row.payload)))
      throw new Error("STOP: the rows changed since the plan: rolled back");
    let n = 0;
    for (const c of again.changes) { await t.frenchItem.update({ where: { id: c.row.id }, data: { payload: c.payload as Prisma.InputJsonValue } }); n++; }
    after = await othersFingerprint(t, ids);
    const changed = Object.keys(before).filter((k) => before[k] !== after[k]);
    if (changed.length) throw new Error(`STOP: the write would change data it must not touch (${changed.join(", ")}): rolled back`);
    console.log(`  updated ${n} of ${again.changes.length}`);
  }, { ...TX_LIMITS, timeout: 300_000, isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  for (const k of Object.keys(before)) console.log(`  untouched ${k}: ${before[k] === after[k] ? "SAME" : "CHANGED"}`);
  // READBACK by parsed content (jsonb reorders keys)
  const back = (await db.frenchItem.findMany({ where: { id: { in: ids } }, select: SELECT })) as unknown as Row[];
  const byId = new Map(back.map((r) => [r.id, r]));
  let ok = 0;
  for (const c of p.changes) {
    const b = byId.get(c.row.id);
    if (b && isDeepStrictEqual(b.payload, c.payload) && b.prompt === c.row.prompt && b.active === c.row.active && b.title === c.row.title) ok++;
    else console.log(`  READBACK MISMATCH ${c.row.id}`);
  }
  const rest = await plan(db);
  console.log(`READBACK: ${ok} of ${p.changes.length} rows equal to the intended content; rows still to change: ${rest.changes.length}; done: ${rest.already.length}/26; problems: ${rest.problems.length}`);
  return ok === p.changes.length && rest.changes.length === 0 && rest.problems.length === 0 ? 0 : 1;
}

const db = prisma443();
main(db)
  .then((c) => { process.exitCode = c; })
  .catch((e) => { console.error(`STOPPED: ${String((e as Error)?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, "[url hidden]").slice(0, 800)}`); process.exitCode = 1; })
  .finally(() => db.$disconnect());

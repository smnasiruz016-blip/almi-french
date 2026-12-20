// RR-483c · owner GREEN (20 Dec 2026, evening): "Label the 180 extra rows 'practice target'". After the official-targets write,
// every remaining active row whose word range / speaking timing is not official is labelled, the same way RR-483b labelled the
// round-1 groups (no more inRound1Green limit). Run AFTER apply-official-targets.mts. The targets themselves do not change: the payload
// gains targetKind "practice" (writing) or timingKind "practice" (speaking), and a prompt that printed "(N–M mots)" names it a
// practice target. Nothing else changes.
//   dry run (default):  node run-apply-fr.mjs almi-french <wt> scripts/rr483c/apply-practice-rest.mts
//   write:              … --write --yes-update --rollback=<before-image.json>
// The write saves a before-image (id, prompt, payload) first, runs in ONE transaction (REPEATABLE READ, 300 s), refuses if a row
// changed since the plan or if any other FrenchItem row / user table would change, then reads every changed row back.
import { createHash } from "node:crypto";
import { writeFileSync, existsSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma443, TX_LIMITS } from "../rr423/db-443";
import { practiceLabelled } from "../../src/lib/rr483b/practice-target";

type Row = { id: string; level: string; skill: string; examFamily: string | null; title: string; prompt: string; active: boolean; payload: Record<string, unknown> };
type Change = { row: Row; prompt: string; payload: Record<string, unknown> };
const SELECT = { id: true, level: true, skill: true, examFamily: true, title: true, prompt: true, active: true, payload: true } as const;

async function plan(db: Pick<PrismaClient, "frenchItem">): Promise<{ rows: Row[]; changes: Change[] }> {
  const rows = (await db.frenchItem.findMany({ where: { skill: { in: ["EXPRESSION_ECRITE", "EXPRESSION_ORALE"] } }, select: SELECT, orderBy: { id: "asc" } })) as unknown as Row[];
  const changes: Change[] = [];
  for (const r of rows) {
    if (!r.active || r.id.startsWith("rr483-")) continue;
    const n = practiceLabelled(r);
    if (n) changes.push({ row: r, ...n });
  }
  return { rows, changes };
}

const md5 = (s: string) => createHash("md5").update(s).digest("hex");
async function othersFingerprint(db: PrismaClient, ids: string[]) {
  const q = async (s: Prisma.Sql) => ((await db.$queryRaw<{ n: bigint; h: string | null }[]>(s))[0]);
  const f = {
    "FrenchItem (all but the rows to label)": await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || active::text || '|' || title || '|' || prompt || '|' || md5(payload::text), ',' ORDER BY id)) AS h FROM "FrenchItem" WHERE NOT (id = ANY(${ids}::text[]))`),
    FrenchAttempt: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || status::text || '|' || "updatedAt"::text, ',' ORDER BY id)) AS h FROM "FrenchAttempt"`),
    FrenchSession: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || status::text || '|' || "updatedAt"::text, ',' ORDER BY id)) AS h FROM "FrenchSession"`),
    User: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || coalesce("subscriptionStatus", '') || '|' || "subscriptionTier"::text, ',' ORDER BY id)) AS h FROM "User"`),
  };
  return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, `${String(v.n)} rows · ${v.h ?? "(empty)"}`]));
}

function report(p: Awaited<ReturnType<typeof plan>>) {
  console.log("RR-483c practice-target labels, all remaining groups (a dry run writes nothing) · migration: none");
  for (const c of p.changes) {
    const r = c.row, q = r.payload;
    const what = [c.payload.targetKind !== q.targetKind ? "+targetKind practice" : "", c.payload.timingKind !== q.timingKind ? "+timingKind practice" : "", c.prompt !== r.prompt ? `prompt "${r.prompt}" → "${c.prompt}"` : ""].filter(Boolean).join(" · ");
    const tgt = r.skill === "EXPRESSION_ECRITE" ? `words ${q.wordMin}–${q.wordMax}` : `prep ${q.prepSeconds} s / speak ${q.speakSeconds} s`;
    console.log(`  ${r.id} | ${r.examFamily} ${r.level} ${r.skill === "EXPRESSION_ECRITE" ? "EE" : "EO"} | ${tgt} | ${r.title} | ${what}`);
  }
  const by: Record<string, number> = {};
  for (const c of p.changes) { const k = `${c.row.examFamily} ${c.row.skill === "EXPRESSION_ECRITE" ? "EE" : "EO"}`; by[k] = (by[k] ?? 0) + 1; }
  console.log(`rows to label: ${p.changes.length} ${JSON.stringify(by)} · prompts relabelled: ${p.changes.filter((c) => c.prompt !== c.row.prompt).length} · targets changed: 0 · rows created/deleted/deactivated: 0`);
}

async function main(db: PrismaClient): Promise<number> {
  const p = await plan(db);
  report(p);
  const write = process.argv.includes("--write");
  if (!write) { console.log("DRY RUN: nothing written."); return 0; }
  if (!process.argv.includes("--yes-update")) { console.log("NOT WRITTEN: the write needs both --write and --yes-update."); return 1; }
  const rb = process.argv.find((a) => a.startsWith("--rollback="))?.slice("--rollback=".length);
  if (!rb) { console.log("NOT WRITTEN: give --rollback=<file> for the before-image."); return 1; }
  if (existsSync(rb)) { console.log(`NOT WRITTEN: ${rb} already exists (never overwrite a before-image).`); return 1; }
  if (p.changes.length === 0) { console.log("nothing to write."); return 0; }
  const image = p.changes.map((c) => ({ id: c.row.id, title: c.row.title, prompt: c.row.prompt, payload: c.row.payload }));
  writeFileSync(rb, JSON.stringify({ what: "RR-483c practice-target labels (remaining groups): before-image (restore prompt + payload by id)", savedAt: new Date().toISOString(), rows: image }, null, 1));
  console.log(`before-image saved: ${image.length} rows → ${rb} (md5 ${md5(JSON.stringify(image))})`);
  const ids = p.changes.map((c) => c.row.id);
  let before: Record<string, string> = {}, after: Record<string, string> = {};
  await db.$transaction(async (tx) => {
    const t = tx as unknown as PrismaClient;
    before = await othersFingerprint(t, ids);
    const again = await plan(t);
    const want = new Map(p.changes.map((c) => [c.row.id, c]));
    if (again.changes.length !== p.changes.length || again.changes.some((c) => !want.has(c.row.id) || !isDeepStrictEqual(c.row.payload, want.get(c.row.id)!.row.payload) || c.row.prompt !== want.get(c.row.id)!.row.prompt))
      throw new Error("STOP: the rows changed since the plan: rolled back");
    let n = 0;
    for (const c of again.changes) {
      await t.frenchItem.update({ where: { id: c.row.id }, data: { prompt: c.prompt, payload: c.payload as Prisma.InputJsonValue } });
      if (++n % 50 === 0) console.log(`  updated ${n} of ${again.changes.length}`);
    }
    after = await othersFingerprint(t, ids);
    const changed = Object.keys(before).filter((k) => before[k] !== after[k]);
    if (changed.length) throw new Error(`STOP: the write would change data it must not touch (${changed.join(", ")}): rolled back`);
    console.log(`  updated ${n} of ${again.changes.length}`);
  }, { ...TX_LIMITS, timeout: 300_000, isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  for (const k of Object.keys(before)) console.log(`  untouched ${k}: ${before[k] === after[k] ? "SAME" : "CHANGED"}`);
  // READBACK: every changed row, compared by parsed content (jsonb reorders keys)
  const back = (await db.frenchItem.findMany({ where: { id: { in: ids } }, select: SELECT })) as unknown as Row[];
  const byId = new Map(back.map((r) => [r.id, r]));
  let ok = 0;
  for (const c of p.changes) {
    const b = byId.get(c.row.id);
    if (b && b.prompt === c.prompt && isDeepStrictEqual(b.payload, c.payload) && b.active === c.row.active && b.title === c.row.title) ok++;
    else console.log(`  READBACK MISMATCH ${c.row.id}`);
  }
  const rest = await plan(db);
  console.log(`READBACK: ${ok} of ${p.changes.length} rows equal to the intended content; rows still to label: ${rest.changes.length}`);
  return ok === p.changes.length && rest.changes.length === 0 ? 0 : 1;
}

const db = prisma443();
main(db)
  .then((c) => { process.exitCode = c; })
  .catch((e) => { console.error(`STOPPED: ${String((e as Error)?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, "[url hidden]").slice(0, 800)}`); process.exitCode = 1; })
  .finally(() => db.$disconnect());

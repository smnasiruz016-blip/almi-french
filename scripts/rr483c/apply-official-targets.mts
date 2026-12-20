// RR-483c · owner GREEN (20 Dec 2026, evening): set the 79 drifted live rows' word and timing targets to the OFFICIAL values
// (src/lib/rr483c/official-targets.ts → src/lib/rr483/official.ts). Rows with no official value (DALF orals) are left alone.
// Labels follow the targets: an official target loses "practice", a target that stays unofficial (TEF preparation) keeps it.
//   dry run (default):  node run-apply-fr.mjs almi-french <wt> scripts/rr483c/apply-official-targets.mts
//   write:              … --write --yes-update --rollback=<before-image.json>
// The write saves a before-image (id, title, prompt, payload) first, runs in ONE transaction (REPEATABLE READ, 300 s), re-plans
// inside it and refuses if a row moved or if any other FrenchItem row / user table would change, then reads every row back.
import { createHash } from "node:crypto";
import { writeFileSync, existsSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma443, TX_LIMITS } from "../rr423/db-443";
import { OFFICIAL_TASK_OF, NOT_DONE_REASON, keyOf, withOfficialTarget } from "../../src/lib/rr483c/official-targets";

type Row = { id: string; level: string; skill: string; examFamily: string | null; title: string; prompt: string; active: boolean; payload: Record<string, unknown> };
type Change = { row: Row; prompt: string; payload: Record<string, unknown> };
const SELECT = { id: true, level: true, skill: true, examFamily: true, title: true, prompt: true, active: true, payload: true } as const;

async function plan(db: Pick<PrismaClient, "frenchItem">) {
  const rows = (await db.frenchItem.findMany({ where: { skill: { in: ["EXPRESSION_ECRITE", "EXPRESSION_ORALE"] }, active: true }, select: SELECT, orderBy: { id: "asc" } })) as unknown as Row[];
  const byKey = new Map<string, Row[]>();
  for (const r of rows) byKey.set(keyOf(r), [...(byKey.get(keyOf(r)) ?? []), r]);
  const problems: string[] = [];
  const changes: Change[] = [], notDone: Row[] = [], already: Row[] = [];
  for (const [k, ref] of OFFICIAL_TASK_OF) {
    const hit = byKey.get(k) ?? [];
    if (hit.length !== 1) { problems.push(`${hit.length} active rows for ${k}`); continue; }
    const r = hit[0];
    if (ref === null) { notDone.push(r); continue; }
    const n = withOfficialTarget(r)!;
    if (n.prompt === r.prompt && isDeepStrictEqual(n.payload, r.payload)) already.push(r);
    else changes.push({ row: r, ...n });
  }
  return { rows, changes, notDone, already, problems };
}

const md5 = (s: string) => createHash("md5").update(s).digest("hex");
async function othersFingerprint(db: PrismaClient, ids: string[]) {
  const q = async (s: Prisma.Sql) => ((await db.$queryRaw<{ n: bigint; h: string | null }[]>(s))[0]);
  const f = {
    "FrenchItem (all but the rows to change)": await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || active::text || '|' || title || '|' || prompt || '|' || md5(payload::text), ',' ORDER BY id)) AS h FROM "FrenchItem" WHERE NOT (id = ANY(${ids}::text[]))`),
    FrenchAttempt: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || status::text || '|' || "updatedAt"::text, ',' ORDER BY id)) AS h FROM "FrenchAttempt"`),
    FrenchSession: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || status::text || '|' || "updatedAt"::text, ',' ORDER BY id)) AS h FROM "FrenchSession"`),
    User: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || coalesce("subscriptionStatus", '') || '|' || "subscriptionTier"::text, ',' ORDER BY id)) AS h FROM "User"`),
  };
  return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, `${String(v.n)} rows · ${v.h ?? "(empty)"}`]));
}

const tgt = (skill: string, p: Record<string, unknown>) =>
  skill === "EXPRESSION_ECRITE"
    ? `words ${p.wordMin}–${p.wordMax ?? "(no max)"}${p.targetKind ? ` [${p.targetKind}]` : ""}`
    : `prep ${p.prepSeconds} s / speak ${p.speakSeconds} s${p.timingKind ? ` [${p.timingKind}]` : ""}`;

function report(p: Awaited<ReturnType<typeof plan>>) {
  console.log("RR-483c official targets for the 79 drifted rows (a dry run writes nothing) · migration: none");
  for (const pr of p.problems) console.log(`  PROBLEM ${pr}`);
  for (const c of p.changes) {
    const r = c.row;
    console.log(`  ${r.id} | ${r.examFamily} ${r.level} ${r.skill === "EXPRESSION_ECRITE" ? "EE" : "EO"} | ${r.title} | ${OFFICIAL_TASK_OF.get(keyOf(r))} | OLD ${tgt(r.skill, r.payload)} → NEW ${tgt(r.skill, c.payload)}${c.prompt !== r.prompt ? ` | prompt "${r.prompt}" → "${c.prompt}"` : ""}`);
  }
  for (const r of p.notDone) console.log(`  NOT CHANGED ${r.id} | ${r.examFamily} ${r.level} EO | ${r.title} | stays ${tgt(r.skill, r.payload)}`);
  if (p.notDone.length) console.log(`  reason: ${NOT_DONE_REASON}`);
  console.log(`table rows: ${OFFICIAL_TASK_OF.size} · to change: ${p.changes.length} · already official: ${p.already.length} · not changed (no official value): ${p.notDone.length} · problems: ${p.problems.length} · rows created/deleted/deactivated: 0`);
}

async function main(db: PrismaClient): Promise<number> {
  const p = await plan(db);
  report(p);
  if (p.problems.length) { console.log("STOP: the table does not match the live rows."); return 1; }
  if (!process.argv.includes("--write")) { console.log("DRY RUN: nothing written."); return 0; }
  if (!process.argv.includes("--yes-update")) { console.log("NOT WRITTEN: the write needs both --write and --yes-update."); return 1; }
  const rb = process.argv.find((a) => a.startsWith("--rollback="))?.slice("--rollback=".length);
  if (!rb) { console.log("NOT WRITTEN: give --rollback=<file> for the before-image."); return 1; }
  if (existsSync(rb)) { console.log(`NOT WRITTEN: ${rb} already exists (never overwrite a before-image).`); return 1; }
  if (p.changes.length === 0) { console.log("nothing to write."); return 0; }
  const image = p.changes.map((c) => ({ id: c.row.id, title: c.row.title, prompt: c.row.prompt, payload: c.row.payload }));
  writeFileSync(rb, JSON.stringify({ what: "RR-483c official targets: before-image (restore prompt + payload by id)", savedAt: new Date().toISOString(), rows: image }, null, 1));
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
      n++;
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
  console.log(`READBACK: ${ok} of ${p.changes.length} rows equal to the intended content; rows still to change: ${rest.changes.length}; already official: ${rest.already.length}`);
  return ok === p.changes.length && rest.changes.length === 0 ? 0 : 1;
}

const db = prisma443();
main(db)
  .then((c) => { process.exitCode = c; })
  .catch((e) => { console.error(`STOPPED: ${String((e as Error)?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, "[url hidden]").slice(0, 800)}`); process.exitCode = 1; })
  .finally(() => db.$disconnect());

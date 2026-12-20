// RR-483 · the create-only write of the 2026 mocks. DRY RUN BY DEFAULT. Pre-approved by the owner ONLY after he says "merged".
//   node run-apply.mjs almi-french <clean worktree> scripts/rr483/apply-rr483.ts                       dry run: writes nothing
//   node run-apply.mjs almi-french <clean worktree> scripts/rr483/apply-rr483.ts --write --yes-insert  the write, then the readback
// Reaches the database only through prisma443() (Neon, port 443). Stops before anything if the pack's md5 differs. Inside ONE
// transaction (REPEATABLE READ) it takes an md5 of every other FrenchItem row, of FrenchAttempt / FrenchSession, of the users'
// subscription / trial / comp columns, ProcessedWebhook and FreeAiUse, before and after its own INSERT, and rolls back if any
// changed. No UPDATE, no DELETE, no table change. Then every created row is read back and compared by content.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Prisma, type PrismaClient } from "@prisma/client";
import { PACK_FILE, PACK_MD5 } from "../../src/lib/rr483/bank";
import { counts, decide, targets, type Decision, type Live } from "../../src/lib/rr483/plan";
import { prisma443, TX_LIMITS } from "../rr423/db-443";

const ROOT = process.cwd();
const MANIFEST = join(ROOT, "src", "content", "rr483-audio", "manifest.json");
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const SELECT = { id: true, level: true, skill: true, taskType: true, examFamily: true, title: true, prompt: true, payload: true, topicTag: true, timeLimitSeconds: true, active: true } as const;

export function clipChecker(file = MANIFEST): (id: string) => boolean {
  if (!existsSync(file)) throw new Error("STOP: no RR-483 audio manifest");
  const m = JSON.parse(readFileSync(file, "utf8")) as Record<string, { file: string; sha256: string; listen: { ok: boolean } }>;
  return (id) => {
    const e = m[id];
    const f = e ? join(ROOT, "public", ...e.file.split("/")) : "";
    return !!e && e.listen.ok && existsSync(f) && sha(readFileSync(f)) === e.sha256;
  };
}

export async function fingerprint(db: Pick<PrismaClient, "$queryRaw">): Promise<Record<string, string>> {
  const q = async (s: Prisma.Sql) => (await db.$queryRaw<{ n: bigint; h: string | null }[]>(s))[0];
  const rows = {
    "FrenchItem (all but RR-483)": await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || active::text || '|' || title || '|' || md5(payload::text) || '|' || "topicTag", ',' ORDER BY id)) AS h FROM "FrenchItem" WHERE id NOT LIKE 'rr483-%'`),
    FrenchAttempt: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || status::text || '|' || "itemId" || '|' || "pointsEarned"::text || '|' || "updatedAt"::text, ',' ORDER BY id)) AS h FROM "FrenchAttempt"`),
    FrenchSession: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || status::text || '|' || "updatedAt"::text, ',' ORDER BY id)) AS h FROM "FrenchSession"`),
    "User (subscription, trial, comp)": await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id || '|' || coalesce("subscriptionStatus", '') || '|' || "subscriptionTier"::text || '|' || coalesce("trialEndsAt"::text, '') || '|' || coalesce("compProUntil"::text, ''), ',' ORDER BY id)) AS h FROM "User"`),
    ProcessedWebhook: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id, ',' ORDER BY id)) AS h FROM "ProcessedWebhook"`),
    FreeAiUse: await q(Prisma.sql`SELECT count(*) AS n, md5(string_agg(id, ',' ORDER BY id)) AS h FROM "FreeAiUse"`),
  };
  return Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, `${String(v.n)} rows · md5 ${v.h ?? "(empty)"}`]));
}

type Db = Pick<PrismaClient, "frenchItem" | "$queryRaw">;
export async function plan(db: Db) {
  const got = createHash("md5").update(readFileSync(join(ROOT, PACK_FILE))).digest("hex");
  if (got !== PACK_MD5) throw new Error(`STOP: ${PACK_FILE} md5 ${got}, pinned ${PACK_MD5}`);
  const t = targets(clipChecker());
  const live = (await db.frenchItem.findMany({ select: SELECT })) as unknown as Live[];
  const d = decide(t, live);
  return { t, live, d, ...counts(live, d) };
}

function report(r: Awaited<ReturnType<typeof plan>>) {
  const n = (k: Decision["kind"]) => r.d.filter((x) => x.kind === k).length;
  console.log("RR-483 plan (a dry run writes nothing) · migration: none");
  console.log(`rows in the pack: ${r.t.length} · to create ${n("create")} (${r.d.filter((x) => x.kind === "create" && x.row.active).length} active, ${r.d.filter((x) => x.kind === "create" && !x.row.active).length} inactive) · already there ${n("already")} · blocked ${n("blocked")}`);
  const by: Record<string, number> = {};
  for (const x of r.d) if (x.kind === "create") by[`${x.row.examFamily} ${x.row.skill}`] = (by[`${x.row.examFamily} ${x.row.skill}`] ?? 0) + 1;
  console.log(`to create per family × skill: ${JSON.stringify(by)}`);
  for (const x of r.d) if (x.kind === "create" && !x.row.active) console.log(`  INACTIVE ${x.row.id}: clips not checked: ${x.row.failedClips.join(", ")}`);
  for (const x of r.d) if (x.kind === "blocked") console.log(`  BLOCKED ${x.row.id}: ${x.reason}`);
  console.log("live rows that change: 0 (no update, no deactivation, no delete)");
  console.log("active rows per family × skill, before → after:");
  for (const k of [...new Set([...Object.keys(r.before), ...Object.keys(r.after)])].sort()) console.log(`  ${k}: ${r.before[k] ?? 0} → ${r.after[k] ?? 0}`);
  const tot = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  console.log(`  total active: ${tot(r.before)} → ${tot(r.after)} (rows in the table ${r.live.length} → ${r.live.length + n("create")})`);
}

async function main(db: PrismaClient): Promise<number> {
  const r = await plan(db);
  report(r);
  const write = process.argv.includes("--write");
  const yes = process.argv.includes("--yes-insert");
  if (!write) { console.log("DRY RUN: nothing written."); return 0; }
  if (!yes) { console.log("NOT WRITTEN: the write needs both --write and --yes-insert."); return 1; }
  if (r.d.some((x) => x.kind === "blocked")) { console.log("NOT WRITTEN: a row is blocked (see above)."); return 1; }
  let before: Record<string, string> = {}, after: Record<string, string> = {};
  await db.$transaction(async (tx) => {
    before = await fingerprint(tx as unknown as PrismaClient);
    const again = await plan(tx as unknown as Db);
    const creates = again.d.filter((x) => x.kind === "create").map((x) => x.row);
    for (let i = 0; i < creates.length; i += 10) {
      const part = creates.slice(i, i + 10);
      const values = Prisma.join(part.map((x) => Prisma.sql`(${x.id}::text, ${x.level}::text::"CefrLevel", ${x.skill}::text::"FrenchSkill", ${x.taskType}::text::"FrenchTaskType", ${x.examFamily}::text::"ExamFamily", ${x.title}::text, ${x.prompt}::text, ${JSON.stringify(x.payload)}::jsonb, ${x.difficulty}::text::"FrenchDifficulty", ${x.guidanceNote}::text, ${x.timeLimitSeconds}::int, ${x.topicTag}::text, ${x.active}::boolean)`));
      const n = await (tx as unknown as PrismaClient).$executeRaw`INSERT INTO "FrenchItem" ("id", "level", "skill", "taskType", "examFamily", "title", "prompt", "payload", "difficulty", "guidanceNote", "timeLimitSeconds", "topicTag", "active") VALUES ${values}`;
      if (n !== part.length) throw new Error(`a batch added ${n} rows, expected ${part.length}: rolled back`);
      console.log(`  written ${i + n} of ${creates.length}`);
    }
    after = await fingerprint(tx as unknown as PrismaClient);
    const changed = Object.keys(before).filter((k) => before[k] !== after[k]);
    if (changed.length) throw new Error(`STOP: the write would change data it must not touch (${changed.join(", ")}): rolled back`);
  }, { ...TX_LIMITS, timeout: 300_000, isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  for (const k of Object.keys(before)) console.log(`  untouched ${k}: ${before[k] === after[k] ? "SAME" : "CHANGED"}`);
  const back = await plan(db); // readback: every row must now be "already" (equal by content)
  const ok = back.d.filter((x) => x.kind === "already").length;
  console.log(`READBACK: ${ok} of ${back.t.length} rows in place and equal by content; to create ${back.d.filter((x) => x.kind === "create").length}; blocked ${back.d.filter((x) => x.kind === "blocked").length}`);
  return ok === back.t.length ? 0 : 1;
}

if (process.argv[1] && /apply-rr483\.ts$/.test(process.argv[1])) {
  const db = prisma443();
  main(db)
    .then((c) => { process.exitCode = c; })
    .catch((e) => { console.error(`STOPPED: ${String((e as Error)?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, "[url hidden]").slice(0, 800)}`); process.exitCode = 1; })
    .finally(() => db.$disconnect());
}

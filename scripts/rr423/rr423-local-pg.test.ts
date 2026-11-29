// RR-423 · the owner's run, for real, against a LOCAL Postgres (never production), with the owner's EXACT client (prisma443(): Prisma +
// @prisma/adapter-neon + the Neon serverless driver over a WebSocket, IPv4 only; here the WebSocket goes to a local proxy).
// The database is built with this repo's own migrations, then filled:
//   - from a production export (C:\Projects\_handoffs\factory\AlmiFrench\DB_FRENCH_EXPORT.json, made by the owner's read-only
//     RR423_export_block.ps1) when it exists;
//   - otherwise from what every deploy's seed:verify says production holds: the seed bank (by running the build's own append.ts)
//     plus the 7 RR-401 factory rows (by the owner's own factory seed), plus a learner, a session and an attempt.
// Proved: the deploy before the write inserts nothing; fresh dry run; "no YES → nothing written"; the write (ONE REPEATABLE READ
// transaction, md5 of every untouched table the same before and after); readback; a second dry run finds nothing; the deploy AFTER
// the write keeps and counts the 70 rows (verify passes); the OLD append.ts (origin/master) would deactivate them; drift → BLOCKED.
// Every process is hidden and none is detached. DATABASE_URL is always set explicitly to the local server (the repo's .env is never
// the source).   npx tsx scripts/rr423/rr423-local-pg.test.ts
import { spawnSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { PrismaClient, type Prisma } from "@prisma/client";
import { neonConfig } from "@neondatabase/serverless";
import { prisma443 } from "./db-443";
import { run } from "./apply-rr423";
import { startWsTcpProxy } from "./ws-tcp-proxy";

const PG_BIN = process.env.PG_BIN ?? "C:\\Program Files\\PostgreSQL\\18\\bin";
const EXPORT = process.env.RR423_EXPORT ?? "C:\\Projects\\_handoffs\\factory\\AlmiFrench\\DB_FRENCH_EXPORT.json";
const exe = (n: string) => join(PG_BIN, process.platform === "win32" ? `${n}.exe` : n);
if (!existsSync(exe("initdb"))) { console.log(`SKIPPED — no PostgreSQL binaries at ${PG_BIN}`); process.exit(0); }

const PORT = 56500 + Math.floor(Math.random() * 300);
const DIR = mkdtempSync(join(tmpdir(), "rr423pg-"));
const local = (db: string) => `postgresql://postgres@127.0.0.1:${PORT}/${db}`;
const envFor = (db: string) => ({ ...process.env, DATABASE_URL: local(db), DATABASE_URL_UNPOOLED: local(db), PGCLIENTENCODING: "UTF8" });
const sh = (cmd: string, args: string[], env: NodeJS.ProcessEnv = process.env) => {
  const r = spawnSync(cmd, args, { windowsHide: true, encoding: "utf8", env, shell: false });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(" ")}: ${(r.stderr || r.stdout).slice(-1500)}`);
  return r.stdout;
};
const tsx = (file: string, db: string, args: string[] = [], extra: Record<string, string> = {}) => spawnSync(process.execPath, [join("node_modules", "tsx", "dist", "cli.mjs"), file, ...args], { windowsHide: true, encoding: "utf8", env: { ...envFor(db), ...extra } });
const psql = (db: string, sql: string) => sh(exe("psql"), ["-h", "127.0.0.1", "-p", String(PORT), "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1", "-qAt", "-c", sql], envFor(db)).trim();
async function capture(f: () => Promise<number>): Promise<{ code: number; out: string }> {
  const lines: string[] = [], log = console.log;
  console.log = (...a: unknown[]) => { lines.push(a.map(String).join(" ")); };
  try { return { code: await f(), out: lines.join("\n") }; } finally { console.log = log; }
}

let pg: ReturnType<typeof spawn> | null = null;
let pass = 0, fail = 0;
const transcript: string[] = [];
(async () => {
  const t = async (name: string, f: () => Promise<void>) => { try { await f(); pass++; console.log(`  PASS  ${name}`); } catch (e) { fail++; console.log(`  FAIL  ${name}\n        ${String((e as Error).message).split("\n").slice(0, 14).join("\n        ")}`); } };
  const oldAppend = join("scripts", "seed", "_append_origin_master.ts");
  try {
    sh(exe("initdb"), ["-D", DIR + "/data", "-U", "postgres", "-A", "trust", "-E", "UTF8"]);
    pg = spawn(exe("postgres"), ["-D", DIR + "/data", "-p", String(PORT), "-c", "listen_addresses=127.0.0.1"], { windowsHide: true, stdio: "ignore" });
    for (let i = 0; i < 60; i++) { if (spawnSync(exe("pg_isready"), ["-h", "127.0.0.1", "-p", String(PORT)], { windowsHide: true }).status === 0) break; await new Promise((r) => setTimeout(r, 500)); }
    psql("postgres", "CREATE DATABASE rr423a");
    sh(process.execPath, [join("node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], envFor("rr423a"));
    let source = "";
    if (existsSync(EXPORT)) {
      const ex = JSON.parse(readFileSync(EXPORT, "utf8")) as { items: Record<string, unknown>[] };
      const c = new PrismaClient({ datasources: { db: { url: local("rr423a") } } });
      await c.frenchItem.createMany({ data: ex.items.map((r) => ({ ...r, payload: r.payload as Prisma.InputJsonValue, createdAt: new Date(String(r.createdAt)) })) as never });
      await c.$disconnect();
      source = `the production export (${ex.items.length} FrenchItem rows)`;
    } else {
      const seed = tsx(join("scripts", "seed", "append.ts"), "rr423a");
      if (seed.status !== 0) throw new Error(`seeding the bank failed: ${seed.stdout}${seed.stderr}`);
      const fac = tsx(join("scripts", "factory", "seed-fr-factory.ts"), "rr423a", ["--confirm"], { FACTORY_WRITE: "yes" });
      if (fac.status !== 0) throw new Error(`the factory seed failed: ${fac.stdout}${fac.stderr}`);
      source = `NO production export on this computer: the seed bank (the build's own append.ts) + the 7 RR-401 factory rows (the owner's factory seed)`;
    }
    // a learner with a trial, a session and an attempt, so the untouched-data md5 covers real rows
    psql("rr423a", `INSERT INTO "User" (id, email, "passwordHash", "referralCode", "trialEndsAt", "updatedAt") VALUES ('u1', 'learner@example.test', 'x', 'r1', now() + interval '2 days', now())`);
    psql("rr423a", `INSERT INTO "FrenchSession" (id, "userId", mode, "examId", level, skill, "targetCount", "updatedAt") VALUES ('s1', 'u1', 'PRACTICE_SET', 'tcf-canada', 'B1', 'COMPREHENSION_ECRITE', 8, now())`);
    psql("rr423a", `INSERT INTO "FrenchAttempt" (id, "userId", "itemId", level, skill, "taskType", "examId", status, "pointsEarned", "pointsMax", "updatedAt") SELECT 'a1', 'u1', id, level, skill, "taskType", 'tcf-canada', 'SCORED', 1, 2, now() FROM "FrenchItem" WHERE skill = 'COMPREHENSION_ECRITE' AND active LIMIT 1`);
    transcript.push(`### filled from: ${source}`, `FrenchItem rows: ${psql("rr423a", `SELECT count(*) FROM "FrenchItem"`)} (active ${psql("rr423a", `SELECT count(*) FROM "FrenchItem" WHERE active`)})`);
    psql("postgres", "CREATE DATABASE rr423c TEMPLATE rr423a");
    {
      const d = new PrismaClient({ datasources: { db: { url: local("rr423c") } } });
      await d.frenchItem.create({ data: { id: "rr423-delf-a1-t1-ce", level: "A1", skill: "COMPREHENSION_ECRITE", taskType: "MCQ", examFamily: "DELF_DALF", title: "DELF A1 · Test 1 · Compréhension écrite", prompt: "edited", payload: { format: "almifrench-test-v1", teile: [] }, difficulty: "CORE", timeLimitSeconds: 0, topicTag: "rr423-test", active: true } });
      await d.$disconnect();
    }

    await t("the deploy before the write inserts nothing and deactivates nothing (seed:prod = append.ts, this branch)", async () => {
      const r = tsx(join("scripts", "seed", "append.ts"), "rr423a");
      transcript.push("### deploy BEFORE the write (append.ts of this branch)", r.stdout.trim());
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /seed:append — 0 created/); assert.match(r.stdout, /nothing to deactivate/); assert.match(r.stdout, /✓ seed:verify/);
      assert.equal(psql("rr423a", `SELECT count(*) FROM "FrenchItem" WHERE id LIKE 'rr423-%'`), "0");
    });

    const proxy = await startWsTcpProxy(PORT);
    const owners = (db: string) => { const c = prisma443(`postgresql://postgres@ep-local-rr423.neon.tech/${db}`); neonConfig.useSecureWebSocket = false; neonConfig.wsProxy = () => `127.0.0.1:${proxy.port}/v2`; return c; };
    const a = owners("rr423a");
    await t("A · fresh dry run: 70 to create, 0 blocked, nothing written", async () => {
      const before = psql("rr423a", `SELECT count(*) FROM "FrenchItem"`);
      const r = await capture(() => run(a, { apply: false, yes: false, expectFresh: true }));
      transcript.push("### A · dry run (--expect-fresh)", r.out);
      assert.equal(r.code, 0, r.out);
      assert.match(r.out, /whole-test rows: 70 in the content · 70 to create \(70 active, 0 inactive\) · 0 already there · 0 blocked/);
      assert.equal(psql("rr423a", `SELECT count(*) FROM "FrenchItem"`), before);
    });
    await t("A · --apply without RR423_CONFIRM=YES writes nothing", async () => {
      const before = psql("rr423a", `SELECT count(*) FROM "FrenchItem"`);
      const r = await capture(() => run(a, { apply: true, yes: false }));
      assert.equal(r.code, 1); assert.match(r.out, /NOT WRITTEN/);
      assert.equal(psql("rr423a", `SELECT count(*) FROM "FrenchItem"`), before);
    });
    await t("A · the write: one REPEATABLE READ transaction; untouched data md5 SAME; readback blocked 0, left to do 0; +70 rows", async () => {
      const n0 = Number(psql("rr423a", `SELECT count(*) FROM "FrenchItem"`));
      const r = await capture(() => run(a, { apply: true, yes: true }));
      transcript.push("### A · the write (RR423_CONFIRM=YES, --apply)", r.out);
      assert.equal(r.code, 0, r.out);
      assert.match(r.out, /blocked 0, left to do 0/);
      assert.ok(!/CHANGED/.test(r.out), "an untouched table changed");
      assert.equal((r.out.match(/: SAME ·/g) ?? []).length, 6);
      assert.equal(Number(psql("rr423a", `SELECT count(*) FROM "FrenchItem"`)), n0 + 70);
      assert.equal(psql("rr423a", `SELECT count(*) FROM "FrenchItem" WHERE id LIKE 'rr423-%' AND active AND "topicTag" = 'rr423-test'`), "70");
    });
    await t("A · a second dry run finds nothing to do", async () => {
      const r = await capture(() => run(a, { apply: false, yes: false }));
      transcript.push("### A · second dry run", r.out);
      assert.match(r.out, /0 to create .* 70 already there · 0 blocked/);
    });
    await a.$disconnect();
    await t("the deploy AFTER the write keeps the 70 rows and its verify counts them (this branch's append.ts)", async () => {
      const r = tsx(join("scripts", "seed", "append.ts"), "rr423a");
      transcript.push("### deploy AFTER the write (append.ts of this branch)", r.stdout.trim());
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /nothing to deactivate/); assert.match(r.stdout, /✓ seed:verify/);
      assert.equal(psql("rr423a", `SELECT count(*) FROM "FrenchItem" WHERE id LIKE 'rr423-%' AND active`), "70");
    });
    await t("WHY append.ts had to change: the OLD append.ts (origin/master) would deactivate all 70 rows on its next deploy", async () => {
      // a template must have no open session: close the ones left on OUR local test database (never anything else)
      psql("postgres", `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'rr423a' AND pid <> pg_backend_pid()`);
      psql("postgres", "CREATE DATABASE rr423old TEMPLATE rr423a");
      writeFileSync(oldAppend, sh("git", ["show", "origin/master:scripts/seed/append.ts"]));
      const r = tsx(oldAppend, "rr423old");
      transcript.push("### an OLD build (origin/master append.ts) after the write", r.stdout.trim());
      assert.match(r.stdout, /70 of \d+ active rows are absent from the bank/);
      assert.equal(psql("rr423old", `SELECT count(*) FROM "FrenchItem" WHERE id LIKE 'rr423-%' AND active`), "0");
    });
    const c = owners("rr423c");
    await t("C · drift: --expect-fresh stops (exit 2); the write leaves the drifted row as it is (BLOCKED) and writes the other 69", async () => {
      const r1 = await capture(() => run(c, { apply: false, yes: false, expectFresh: true }));
      assert.equal(r1.code, 2, r1.out); assert.match(r1.out, /BLOCKED rr423-delf-a1-t1-ce/);
      const r2 = await capture(() => run(c, { apply: true, yes: true }));
      assert.equal(r2.code, 1, r2.out);
      assert.equal(psql("rr423c", `SELECT prompt FROM "FrenchItem" WHERE id = 'rr423-delf-a1-t1-ce'`), "edited");
      assert.equal(psql("rr423c", `SELECT count(*) FROM "FrenchItem" WHERE id LIKE 'rr423-%'`), "70");
    });
    await c.$disconnect();
    proxy.server.close();
  } catch (e) {
    fail++; console.log(`  FAIL  setup: ${String((e as Error).message).slice(0, 1500)}`);
  } finally {
    try { if (existsSync(oldAppend)) unlinkSync(oldAppend); } catch { /* reported by git status */ }
    if (pg?.pid) {
      spawnSync(exe("pg_ctl"), ["stop", "-D", DIR + "/data", "-m", "fast", "-w"], { windowsHide: true });
      if (pg.exitCode === null) pg.kill();
      await new Promise((r) => setTimeout(r, 1000));
    }
    try { rmSync(DIR, { recursive: true, force: true }); } catch { /* the OS cleans a locked temp file */ }
    if (transcript.length) writeFileSync(join("scripts", "rr423", "local-pg-run.txt"), transcript.join("\n") + "\n");
    console.log(`RR-423 local-pg: ${pass} pass, ${fail} fail`);
    process.exit(fail ? 1 : 0);
  }
})();

// RR-483 · one full mock: its four sections in the official order, each with the official count and time.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { findMock, mockName, mockSlug, rowsFor, examKeyOf } from "@/lib/rr483/bank";
import { formatByKey } from "@/lib/rr483/official";

export const metadata = { title: "Full mock" };

export default async function MockPage({ params }: { params: Promise<{ mock: string }> }) {
  const user = await requireUser();
  const m = findMock((await params).mock);
  if (!m) notFound();
  const f = formatByKey(examKeyOf(m))!;
  const rows = rowsFor(m);
  const live = new Set((await prisma.frenchItem.findMany({ where: { id: { in: rows.map((r) => r.id) }, active: true }, select: { id: true } })).map((r) => r.id));
  const done = await prisma.frenchAttempt.findMany({ where: { userId: user.id, itemId: { in: rows.map((r) => r.id) }, status: "SCORED" }, select: { itemId: true, scoreEstimate: true }, orderBy: { submittedAt: "desc" } });
  const last = new Map<string, unknown>();
  for (const d of done) if (!last.has(d.itemId)) last.set(d.itemId, d.scoreEstimate);
  const co = rows.find((r) => r.skill === "COMPREHENSION_ORALE")!;
  const ce = rows.find((r) => r.skill === "COMPREHENSION_ECRITE")!;
  const ee = rows.filter((r) => r.skill === "EXPRESSION_ECRITE");
  const eo = rows.filter((r) => r.skill === "EXPRESSION_ORALE");
  const sc = (id: string) => {
    const e = last.get(id) as { scale?: { score: number; nclc: number | null } } | undefined;
    return e?.scale ? ` · last: ${e.scale.score} (estimated NCLC ${e.scale.nclc ?? "below 4"})` : "";
  };
  const obj = (code: "CO" | "CE") => f.objective.find((o) => o.code === code)!;
  const card = "block rounded-2xl border border-almi-bg-peach bg-almi-paper p-5 hover:border-almi-coral/50";
  const off = "block rounded-2xl border border-almi-bg-peach bg-almi-bg p-5 text-almi-text-muted";
  const sections: { href: string; ok: boolean; title: string; line: string }[] = [
    { href: `/practice/tests/${co.id}`, ok: live.has(co.id), title: "1. Compréhension orale", line: `${obj("CO").items} questions · ${obj("CO").minutes} min${sc(co.id)}` },
    { href: `/practice/tests/${ce.id}`, ok: live.has(ce.id), title: "2. Compréhension écrite", line: `${obj("CE").items} questions · ${obj("CE").minutes} min${sc(ce.id)}` },
    { href: `/practice/mocks/${mockSlug(m)}/ee`, ok: ee.every((r) => live.has(r.id)), title: "3. Expression écrite", line: `${f.writing.tasks.map((t) => `${t.label} ${t.max === null ? `${t.min}+` : `${t.min}–${t.max}`} words`).join(" · ")} · ${f.writing.minutes} min` },
    { href: `/practice/mocks/${mockSlug(m)}/eo`, ok: eo.every((r) => live.has(r.id)), title: "4. Expression orale", line: `${f.speaking.tasks.length} tasks · ${f.speaking.minutes} min${f.speaking.prepNote ? ` (${f.speaking.prepNote})` : ""}` },
  ];
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-10">
      <h1 className="font-display text-2xl font-bold text-almi-ink">{mockName(m)}</h1>
      <p className="text-sm text-almi-text">Take the sections in order. Each section has its own official clock; the clock survives a reload, and a section ends when it reaches zero.</p>
      <div className="space-y-3">
        {sections.map((s) => s.ok ? (
          <Link key={s.title} href={s.href} className={card} data-testid={`section-${s.title[0]}`}>
            <span className="font-display font-semibold text-almi-ink">{s.title}</span>
            <span className="mt-1 block text-sm text-almi-text">{s.line}</span>
          </Link>
        ) : (
          <div key={s.title} className={off}><span className="font-display font-semibold">{s.title}</span><span className="mt-1 block text-sm">{s.line} · coming soon</span></div>
        ))}
      </div>
      <p className="text-xs text-almi-text-muted">Scores are AlmiFrench estimates, not official scores.</p>
      <Link href="/practice/mocks" className="inline-block text-sm font-semibold text-almi-coral-text underline">← All full mocks</Link>
    </div>
  );
}

// RR-423 G2/G3 · one whole test. The page sends the SANITIZED copy only (no key, no why, no CO script) and the official module time.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isFrTest, TEST_TOPIC } from "@/lib/rr423/format";
import { EXAMS, MODULE_NAME } from "@/lib/rr423/content";
import { sanitizeTest } from "@/lib/rr423/test";
import { NO_NCLC, SCORE_LABEL, TRADEMARKS } from "@/lib/rr423/labels";
import { TestRunner } from "@/components/french/TestRunner";

export const metadata = { title: "Practice test" };

export default async function TestPage({ params }: { params: Promise<{ itemId: string }> }) {
  await requireUser();
  const { itemId } = await params;
  const item = await prisma.frenchItem.findFirst({ where: { id: itemId, active: true, topicTag: TEST_TOPIC } });
  if (!item || !isFrTest(item.payload)) notFound();
  const exam = EXAMS.find((e) => e.key === (item.payload as { exam: string }).exam);
  if (!exam) notFound();
  const p = item.payload;
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">{exam.name} · Test {p.test} · {MODULE_NAME[p.module]}</p>
      <h1 className="font-display text-2xl font-bold text-almi-ink">{item.title}</h1>
      <TestRunner itemId={item.id} payload={sanitizeTest(p)} minutes={exam.minutes[p.module]} scoreLabel={SCORE_LABEL} />
      <p className="text-xs text-almi-text-muted">{NO_NCLC} {TRADEMARKS}</p>
      <Link href="/practice/tests" className="inline-block text-sm font-semibold text-almi-coral-text underline">← All practice tests</Link>
    </div>
  );
}

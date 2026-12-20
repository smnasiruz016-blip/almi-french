// RR-483 · a mock's Expression écrite section (official clock, live word counter per task, existing AI feedback per task).
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { examKeyOf, findMock, mockName, mockSlug, rowsFor } from "@/lib/rr483/bank";
import { formatByKey, officialWritingRule } from "@/lib/rr483/official";
import { MockWriting, type WritingTaskView } from "@/components/french/MockWriting";

export const metadata = { title: "Mock · Expression écrite" };

export default async function MockWritingPage({ params }: { params: Promise<{ mock: string }> }) {
  await requireUser();
  const m = findMock((await params).mock);
  if (!m) notFound();
  const examId = examKeyOf(m);
  const f = formatByKey(examId)!;
  const ids = rowsFor(m).filter((r) => r.skill === "EXPRESSION_ECRITE").map((r) => r.id);
  const items = await prisma.frenchItem.findMany({ where: { id: { in: ids }, active: true } });
  if (items.length !== ids.length) notFound();
  const byId = new Map(items.map((i) => [i.id, i]));
  const tasks: WritingTaskView[] = ids.map((id) => {
    const p = byId.get(id)!.payload as { task: string; situation?: string; instruction: string; wordMin: number; wordMax: number | null; taskMinutes?: number | null };
    return { itemId: id, label: p.task, minutes: p.taskMinutes ?? null, situation: p.situation ?? null, instruction: p.instruction, rule: officialWritingRule(examId, p) };
  });
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">{mockName(m)}</p>
      <h1 className="font-display text-2xl font-bold text-almi-ink">Expression écrite · {f.writing.minutes} minutes</h1>
      <MockWriting mockId={m.mock_id} examId={examId} minutes={f.writing.minutes} tasks={tasks} />
      <Link href={`/practice/mocks/${mockSlug(m)}`} className="inline-block text-sm font-semibold text-almi-coral-text underline">← Back to the mock</Link>
    </div>
  );
}

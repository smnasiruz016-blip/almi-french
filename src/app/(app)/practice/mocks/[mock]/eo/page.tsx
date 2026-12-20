// RR-483 · a mock's Expression orale section: the timed speaking simulator with the official per-task timers and the examiner's
// prompts pre-rendered with an Edge voice.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { examKeyOf, findMock, mockName, mockSlug, rowsFor } from "@/lib/rr483/bank";
import { formatByKey } from "@/lib/rr483/official";
import { clipOfLines, servedUrl } from "@/lib/rr423/clip-for-item";
import { SpeakingSimulator, type SpeakingTaskView } from "@/components/french/SpeakingSimulator";

export const metadata = { title: "Mock · Expression orale" };

export default async function MockSpeakingPage({ params }: { params: Promise<{ mock: string }> }) {
  await requireUser();
  const m = findMock((await params).mock);
  if (!m) notFound();
  const examId = examKeyOf(m);
  const f = formatByKey(examId)!;
  const ids = rowsFor(m).filter((r) => r.skill === "EXPRESSION_ORALE").map((r) => r.id);
  const items = await prisma.frenchItem.findMany({ where: { id: { in: ids }, active: true } });
  if (items.length !== ids.length) notFound();
  const byId = new Map(items.map((i) => [i.id, i]));
  const tasks: SpeakingTaskView[] = ids.map((id) => {
    const p = byId.get(id)!.payload as { task: string; taskPrompt: string; prepSeconds: number | null; speakSeconds: number; examinerLines: { voice: string; text: string }[] };
    const off = f.speaking.tasks.find((x) => x.label === p.task);
    return { key: id, itemId: id, label: p.task, task: off?.task ?? "", promptText: p.taskPrompt, examinerUrl: servedUrl(clipOfLines(p.examinerLines)), prepSeconds: p.prepSeconds, speakSeconds: p.speakSeconds, prepBefore: false };
  });
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">{mockName(m)}</p>
      <h1 className="font-display text-2xl font-bold text-almi-ink">Expression orale · {f.speaking.minutes} minutes</h1>
      {f.speaking.prepNote && <p className="text-sm text-almi-text">{f.speaking.prepNote}</p>}
      <SpeakingSimulator tasks={tasks} examId={examId} />
      <Link href={`/practice/mocks/${mockSlug(m)}`} className="inline-block text-sm font-semibold text-almi-coral-text underline">← Back to the mock</Link>
    </div>
  );
}

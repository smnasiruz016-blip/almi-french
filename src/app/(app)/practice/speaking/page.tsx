// RR-483 · the speaking timer for every exam version, with the official per-task timers (TCF Canada, TCF IRN, TCF tout public,
// TEF Canada, TEF IRN, DELF A1–B2 and DALF C1/C2 preparation). Timer and private recording only: no AI here (the mocks' speaking
// sections have the AI feedback).
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { FORMATS, formatByKey } from "@/lib/rr483/official";
import { SpeakingSimulator, type SpeakingTaskView } from "@/components/french/SpeakingSimulator";

export const metadata = { title: "Speaking timer" };

export default async function SpeakingTimerPage({ searchParams }: { searchParams: Promise<{ exam?: string }> }) {
  await requireUser();
  const f = formatByKey((await searchParams).exam ?? "") ?? formatByKey("tcf-canada")!;
  const tasks: SpeakingTaskView[] = f.speaking.tasks.map((t, i) => ({
    key: `${f.key}-${i}`, itemId: null, label: t.label, task: t.task, promptText: null, examinerUrl: null,
    prepSeconds: t.prepSeconds, speakSeconds: t.prepSeconds && !t.prepBefore ? t.totalSeconds - t.prepSeconds : t.totalSeconds, prepBefore: !!t.prepBefore, slotLabel: t.slotLabel ?? null,
  }));
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-10">
      <h1 className="font-display text-2xl font-bold text-almi-ink">Speaking timer · {f.name}</h1>
      <nav className="flex flex-wrap gap-2" aria-label="Exam">
        {FORMATS.map((x) => (
          <Link key={x.key} href={`/practice/speaking?exam=${x.key}`} className={`rounded-full border px-3 py-1.5 text-sm ${x.key === f.key ? "border-almi-coral bg-almi-coral/10 font-semibold text-almi-ink" : "border-almi-bg-peach text-almi-text"}`}>{x.name}</Link>
        ))}
      </nav>
      <p className="text-sm text-almi-text">Official timers for the {f.name} oral ({f.speaking.minutes}{typeof f.speaking.minutes === "number" ? " min" : ""}). {f.speaking.prepNote ?? ""}</p>
      <SpeakingSimulator tasks={tasks} examId={null} />
      <p className="text-xs text-almi-text-muted">For AI feedback on a spoken answer, use a full mock&apos;s speaking section or the practice picker.</p>
    </div>
  );
}

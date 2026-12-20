// RR-423 G2/G3 · one whole test. The page sends the SANITIZED copy only (no key, no why; no CO script in exam mode) and the
// official module time. RR-483: exam mode (default) or practice mode (?mode=practice: replay + transcript); the 2026 mocks.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isFrTest, TEST_TOPIC } from "@/lib/rr423/format";
import { EXAMS, MODULE_NAME } from "@/lib/rr423/content";
import { sanitizeTest, type RunMode } from "@/lib/rr423/test";
import { NO_NCLC, SCORE_LABEL, TRADEMARKS } from "@/lib/rr423/labels";
import { TestRunner } from "@/components/french/TestRunner";
import { formatFor } from "@/lib/rr483/official";

export const metadata = { title: "Practice test" };

export default async function TestPage({ params, searchParams }: { params: Promise<{ itemId: string }>; searchParams: Promise<{ mode?: string }> }) {
  await requireUser();
  const { itemId } = await params;
  const mode: RunMode = (await searchParams).mode === "practice" ? "practice" : "exam";
  const item = await prisma.frenchItem.findFirst({ where: { id: itemId, active: true, topicTag: TEST_TOPIC } });
  if (!item || !isFrTest(item.payload)) notFound();
  const exam = EXAMS.find((e) => e.key === (item.payload as { exam: string }).exam);
  if (!exam) notFound();
  const p = item.payload;
  const fmt = formatFor(exam.examId);
  // TCF/TEF: the official play count comes from the RR-483 specs (TEF: not confirmed). DELF/DALF: the RR-423 source of truth.
  const playsConfirmed = exam.family === "DELF_DALF" ? true : fmt?.plays != null;
  const co = p.module === "co";
  const label = p.mock ? `${exam.name} · Mock ${p.test} (2026) · ${MODULE_NAME[p.module]}` : `${exam.name} · Test ${p.test} · ${MODULE_NAME[p.module]}`;
  const tab = "inline-flex min-h-[40px] items-center rounded-full border px-4 text-sm font-semibold";
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">{label}</p>
      <h1 className="font-display text-2xl font-bold text-almi-ink">{item.title}</h1>
      {co && (
        <nav className="flex flex-wrap gap-2" aria-label="Listening mode">
          <Link href={`/practice/tests/${item.id}`} data-testid="mode-exam" className={`${tab} ${mode === "exam" ? "border-almi-coral bg-almi-coral/10 text-almi-ink" : "border-almi-bg-peach text-almi-text"}`}>Exam mode</Link>
          <Link href={`/practice/tests/${item.id}?mode=practice`} data-testid="mode-practice" className={`${tab} ${mode === "practice" ? "border-almi-coral bg-almi-coral/10 text-almi-ink" : "border-almi-bg-peach text-almi-text"}`}>Practice mode</Link>
        </nav>
      )}
      {co && (
        <p className="text-xs text-almi-text-muted">
          {mode === "exam"
            ? exam.key === "tcf-canada"
              ? "Exam mode: each recording plays once, and its question appears after the audio, as in the TCF."
              : playsConfirmed
                ? "Exam mode: each recording plays as often as in the exam."
                : "Exam mode: AlmiFrench plays each recording once. The official pages do not confirm how often this exam plays it."
            : "Practice mode: replay each recording as often as you like and read its transcript. The section clock still runs."}
        </p>
      )}
      <TestRunner key={`${item.id}:${mode}`} itemId={item.id} payload={sanitizeTest(p, mode)} minutes={exam.minutes[p.module]} scoreLabel={SCORE_LABEL} mode={mode} playsConfirmed={playsConfirmed} questionAfterAudio={exam.key === "tcf-canada"} />
      <p className="text-xs text-almi-text-muted">{p.mock ? "Scores are AlmiFrench estimates, not official scores." : NO_NCLC} {TRADEMARKS}</p>
      <Link href={p.mock ? "/practice/mocks" : "/practice/tests"} className="inline-block text-sm font-semibold text-almi-coral-text underline">{p.mock ? "← All full mocks" : "← All practice tests"}</Link>
    </div>
  );
}

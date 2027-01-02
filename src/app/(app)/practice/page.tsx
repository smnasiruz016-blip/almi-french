// Practice picker: choose an exam → CEFR level → skill, then run a practice item.
// Reading/Listening are free (auto-marked); Writing/Speaking are Pro (AI feedback), with one
// of each AI-scored inside the free 48 hours (RR-397).

import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { FreeTimeBanner } from "@/components/FreeTimeBanner";
import { EXAMS, EXAM_FAMILIES, examsByFamily } from "@/lib/french/exams";
import { LEVELS, LEVEL_LABEL, SKILL_ORDER, SKILL_LABEL, SKILL_SLUG, isObjective } from "@/lib/french/types";
import { formatFor } from "@/lib/rr483/official";
import { OfficialFormat } from "@/components/french/OfficialFormat";
import { CourseLink } from "@/components/CourseLink";

export const metadata = { title: "Practice" };

export default async function PracticePage({
  searchParams,
}: {
  searchParams: Promise<{ exam?: string; level?: string }>;
}) {
  const user = await requireUser();
  const { exam: examId, level } = await searchParams;
  const exam = EXAMS.find((e) => e.id === examId);
  const format = exam ? formatFor(exam.id) : null;

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="font-display text-3xl font-bold text-almi-ink">Choose your practice</h1>
      <p className="mt-2 text-sm text-almi-text-muted">
        Pick the exam your goal needs, your level, then a skill. Compréhension de l&apos;oral &amp; écrite
        are free; Expression écrite &amp; orale get AI feedback (Pro, and one of each in your free 48 hours).
        Estimates only — confirm with the official body.
      </p>
      <div className="mt-5">
        <CourseLink />
      </div>

      <div className="mt-4">
        <FreeTimeBanner user={user} />
      </div>

      {/* RR-423: whole practice tests (TCF/TEF Canada, DELF A1–B2, DALF C1) and the Expression packs */}
      <Link href="/practice/tests" data-testid="link-tests" className="mt-6 block rounded-2xl border border-almi-accent/40 bg-almi-accent/10 p-5 hover:border-almi-accent">
        <span className="font-display text-lg font-semibold text-almi-ink">Whole practice tests</span>
        <span className="mt-1 block text-sm text-almi-text">Five full listening and reading tests each for TCF Canada, TEF Canada, DELF A1–B2 and DALF C1, timed like the exam, then every answer explained. Plus writing and speaking tasks with model answers.</span>
      </Link>
      {/* RR-483 */}
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Link href="/practice/mocks" data-testid="link-mocks" className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-4 text-sm hover:border-almi-coral/50"><span className="font-display font-semibold text-almi-ink">Full timed mocks</span><span className="mt-1 block text-xs text-almi-text-muted">TCF Canada ×3, TEF Canada ×2, all four sections</span></Link>
        <Link href="/practice/speaking" data-testid="link-speaking" className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-4 text-sm hover:border-almi-coral/50"><span className="font-display font-semibold text-almi-ink">Speaking timer</span><span className="mt-1 block text-xs text-almi-text-muted">Official per-task timers, every exam</span></Link>
        <Link href="/practice/mistakes" data-testid="link-mistakes" className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-4 text-sm hover:border-almi-coral/50"><span className="font-display font-semibold text-almi-ink">Mistake book</span><span className="mt-1 block text-xs text-almi-text-muted">Your wrong answers, with spaced review</span></Link>
      </div>

      {/* Step 1 — exam */}
      <section className="mt-8">
        <h2 className="font-display text-lg font-semibold text-almi-ink">1. Exam</h2>
        <div className="mt-3 space-y-4">
          {EXAM_FAMILIES.map((fam) => (
            <div key={fam}>
              <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">{fam}</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {examsByFamily(fam).map((e) => (
                  <Link
                    key={e.id}
                    href={`/practice?exam=${e.id}`}
                    className={`rounded-full border px-3 py-1.5 text-sm ${
                      e.id === examId
                        ? "border-almi-coral bg-almi-coral/10 font-semibold text-almi-ink"
                        : "border-almi-bg-peach text-almi-text hover:border-almi-coral/50"
                    }`}
                  >
                    {e.name}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {exam && (
        <section className="mt-8">
          <h2 className="font-display text-lg font-semibold text-almi-ink">2. Level</h2>
          <p className="mt-1 text-xs text-almi-text-muted">{exam.keyHonestFact}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {LEVELS.map((l) => (
              <Link
                key={l}
                href={`/practice?exam=${exam.id}&level=${l}`}
                className={`rounded-full border px-3 py-1.5 text-sm ${
                  l === level
                    ? "border-almi-coral bg-almi-coral/10 font-semibold text-almi-ink"
                    : "border-almi-bg-peach text-almi-text hover:border-almi-coral/50"
                }`}
              >
                {LEVEL_LABEL[l]}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* RR-483: the OFFICIAL format of every exam version (counts, timers, word limits), from src/lib/rr483/official.ts */}
      {format && <OfficialFormat f={format} />}
      {!format && exam && (
        <p className="mt-8 text-xs text-almi-text-muted">AlmiFrench has not confirmed the official format of {exam.name} from its official pages, so none is shown here.</p>
      )}

      {exam && level && (
        <section className="mt-8">
          <h2 className="font-display text-lg font-semibold text-almi-ink">3. Skill</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {SKILL_ORDER.map((s) => (
              <Link
                key={s}
                href={`/practice/run?exam=${exam.id}&level=${level}&skill=${SKILL_SLUG[s]}`}
                className="flex flex-col rounded-2xl border border-almi-bg-peach bg-almi-paper p-4 hover:border-almi-coral/50"
              >
                <span className="font-display font-semibold text-almi-ink">{SKILL_LABEL[s]}</span>
                <span className="mt-1 text-xs text-almi-text-muted">
                  {isObjective(s) ? "Auto-marked · Free" : "AI feedback · Pro"}
                </span>
              </Link>
            ))}
          </div>
          {/* RR-483 "no repeat" mode */}
          <p className="mt-3 text-xs text-almi-text-muted" data-testid="no-repeat">
            No-repeat mode (only items you have never submitted):{" "}
            {SKILL_ORDER.map((s, i) => (
              <span key={s}>{i ? " · " : ""}<Link href={`/practice/run?exam=${exam.id}&level=${level}&skill=${SKILL_SLUG[s]}&norepeat=1`} className="font-semibold text-almi-coral-text underline">{SKILL_LABEL[s]}</Link></span>
            ))}
          </p>
        </section>
      )}

      <p className="mt-10 text-xs text-almi-text-muted">
        Not sure which exam?{" "}
        <Link href="/which-french-test" className="font-semibold text-almi-coral-text hover:underline">
          Which French test do you need? →
        </Link>
      </p>
    </div>
  );
}

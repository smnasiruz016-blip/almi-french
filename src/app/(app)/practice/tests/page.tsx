// RR-423 G2 · whole practice tests: 5 each for TCF Canada, TEF Canada, DELF A1–B2 and DALF C1 (Compréhension de l'oral + écrite),
// and the Expression packs of every exam (DALF C2: pack only). A test appears only when its row is in the database and active; its
// last result is the learner's own scored attempt (real data).
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TEST_TOPIC } from "@/lib/rr423/format";
import { EXAMS, CONTENT, MODULE_NAME, testId, type ModuleKey } from "@/lib/rr423/content";
import { packUnits } from "@/lib/rr423/packs";
import { NO_NCLC, ORIGINAL, SCORE_LABEL, TRADEMARKS } from "@/lib/rr423/labels";
import { CourseLink } from "@/components/CourseLink";

export const metadata = { title: "Practice tests" };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export default async function TestsPage() {
  const user = await requireUser();
  const rows = await prisma.frenchItem.findMany({ where: { topicTag: TEST_TOPIC, active: true }, select: { id: true } });
  const live = new Set(rows.map((r) => r.id));
  const last = rows.length
    ? await prisma.frenchAttempt.findMany({ where: { userId: user.id, itemId: { in: [...live] }, status: "SCORED" }, orderBy: { submittedAt: "desc" }, select: { itemId: true, pointsEarned: true, pointsMax: true } })
    : [];
  const lastOf = new Map<string, { pointsEarned: number; pointsMax: number }>();
  for (const a of last) if (!lastOf.has(a.itemId)) lastOf.set(a.itemId, a);
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-6 py-12">
      <header>
        <h1 className="font-display text-3xl font-bold text-almi-ink">Whole practice tests</h1>
        <p className="mt-2 text-sm text-almi-text">
          Five tests per exam. Each Compréhension de l&apos;oral and Compréhension écrite test has every part, in order, with the item count and the
          time of the official format. One point per item; after you submit you see every right answer and why. Listening audio uses recorded voices
          (Canadian French for TCF and TEF Canada, French from France for DELF and DALF).
        </p>
        <div className="mt-5">
          <CourseLink />
        </div>
        <p className="mt-2 text-xs text-almi-text-muted">{SCORE_LABEL}. {NO_NCLC}</p>
      </header>
      {EXAMS.map((exam) => (
        <section key={exam.key} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-exam={exam.key}>
          <h2 className="font-display text-lg font-semibold text-almi-ink">{exam.name}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {(["co", "ce"] as ModuleKey[]).map((m) => (
              <div key={m}>
                <h3 className="text-sm font-semibold text-almi-ink">{MODULE_NAME[m]} · {exam.minutes[m]} min</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5].map((n) => {
                    const id = testId(exam.key, m, n);
                    const r = lastOf.get(id);
                    return (
                      <li key={n}>
                        {live.has(id) ? (
                          <Link href={`/practice/tests/${id}`} data-testid={`open-${id}`} className="inline-flex min-h-[44px] items-center rounded-full border border-almi-coral/50 bg-almi-coral/10 px-4 text-sm font-semibold text-almi-ink hover:border-almi-coral">
                            Test {n}{r ? ` · ${r.pointsEarned}/${r.pointsMax}` : ""}
                          </Link>
                        ) : (
                          <span className="inline-flex min-h-[44px] items-center rounded-full border border-almi-bg-peach px-4 text-sm text-almi-text-muted">Test {n} · soon</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          <Link href={`/practice/packs/${slug(exam.name)}`} className="mt-4 inline-block text-sm font-semibold text-almi-coral-text underline">
            Expression écrite &amp; orale · {packUnits(exam.name).length} tasks with model answers →
          </Link>
        </section>
      ))}
      {CONTENT.exams.filter((e) => !EXAMS.some((x) => x.name === e.name)).map((e) => (
        <section key={e.name} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5">
          <h2 className="font-display text-lg font-semibold text-almi-ink">{e.name}</h2>
          <p className="mt-2 text-sm text-almi-text">No scored test: practice tasks with model answers only.</p>
          <Link href={`/practice/packs/${slug(e.name)}`} className="mt-3 inline-block text-sm font-semibold text-almi-coral-text underline">{packUnits(e.name).length} tasks with model answers →</Link>
        </section>
      ))}
      <p className="text-xs text-almi-text-muted">{ORIGINAL} {TRADEMARKS}</p>
    </div>
  );
}

// RR-483 · the 2026 full timed mocks: TCF Canada ×3 and TEF Canada ×2, every section in the official order, count and time.
// A section appears as open only when its row is in the database and active (the owner writes the rows after the merge).
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PACK, mockName, mockSlug, rowsFor } from "@/lib/rr483/bank";
import { formatByKey } from "@/lib/rr483/official";
import { ExamDayFacts } from "@/components/french/ExamDayFacts";
import { ORIGINAL, TRADEMARKS } from "@/lib/rr423/labels";
import { CourseLink } from "@/components/CourseLink";

export const metadata = { title: "Full mocks" };

export default async function MocksPage() {
  await requireUser();
  const ids = PACK.mocks.flatMap((m) => rowsFor(m).map((r) => r.id));
  const live = new Set((await prisma.frenchItem.findMany({ where: { id: { in: ids }, active: true }, select: { id: true } })).map((r) => r.id));
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-6 py-12">
      <header>
        <h1 className="font-display text-3xl font-bold text-almi-ink">Full timed mocks</h1>
        <p className="mt-2 text-sm text-almi-text">
          Three TCF Canada and two TEF Canada mocks, each with all four sections in the official counts and times. Listening and reading are
          scored on the exam&apos;s scale (TCF 100–699, TEF 0–699) with an estimated NCLC; writing and speaking use the AI feedback. Every score
          is an AlmiFrench estimate, not an official score.
        </p>
        <div className="mt-5">
          <CourseLink />
        </div>
      </header>
      {PACK.mocks.map((m) => {
        const f = formatByKey(m.exam === "TCF Canada" ? "tcf-canada" : "tef-canada")!;
        const rows = rowsFor(m);
        const open = rows.filter((r) => live.has(r.id)).length;
        return (
          <section key={m.mock_id} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-mock={m.mock_id}>
            <h2 className="font-display text-lg font-semibold text-almi-ink">{mockName(m)}</h2>
            <p className="mt-1 text-sm text-almi-text">
              {f.objective.map((o) => `${o.code} ${o.items} questions · ${o.minutes} min`).join(" · ")} · EE {f.writing.tasks.length} tasks · {f.writing.minutes} min · EO {f.speaking.tasks.length} tasks · {f.speaking.minutes} min
            </p>
            {open > 0 ? (
              <Link href={`/practice/mocks/${mockSlug(m)}`} data-testid={`open-${mockSlug(m)}`} className="mt-3 inline-flex min-h-[44px] items-center rounded-full border border-almi-coral/50 bg-almi-coral/10 px-4 text-sm font-semibold text-almi-ink hover:border-almi-coral">
                Start or continue →
              </Link>
            ) : (
              <p className="mt-3 text-sm text-almi-text-muted">Coming soon.</p>
            )}
          </section>
        );
      })}
      <ExamDayFacts />
      <p className="text-xs text-almi-text-muted">{ORIGINAL} {TRADEMARKS}</p>
    </div>
  );
}

// RR-483 · the mistake book with spaced review: every listening / reading question the learner got wrong last time, the right
// answer and why, and when to review it (1, 3, 7, 14, 30 days after the latest miss). Read from their own scored attempts.
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mistakeBook, INTERVAL_DAYS, type Mistake } from "@/lib/rr483/mistakes";
import { TEST_TOPIC } from "@/lib/rr423/format";

export const metadata = { title: "Mistake book" };
export const dynamic = "force-dynamic";

function List({ items }: { items: Mistake[] }) {
  return (
    <ul className="mt-3 space-y-2">
      {items.map((m) => (
        <li key={m.key} className="rounded-xl border border-almi-bg-peach bg-almi-paper px-4 py-3" data-testid="mistake">
          <p className="text-xs text-almi-text-muted">{m.title} · missed {m.misses}× · review {m.due.toISOString().slice(0, 10)}</p>
          <p className="mt-1 text-sm font-medium text-almi-ink" lang="fr">{m.stem}</p>
          <p className="mt-1 text-sm text-almi-text">Your answer: <span lang="fr" className="text-almi-coral-text">{m.your}</span></p>
          <p className="text-sm text-almi-text">Right answer: <span lang="fr" className="font-medium text-almi-ink">{m.correct}</span></p>
          {m.why && <p className="mt-1 text-sm text-almi-text-muted" lang="fr"><span className="font-semibold">Pourquoi :</span> {m.why}</p>}
          {m.href && <Link href={m.href} className="mt-1 inline-block text-xs font-semibold text-almi-coral-text underline">Take it again →</Link>}
        </li>
      ))}
    </ul>
  );
}

export default async function MistakesPage() {
  const user = await requireUser();
  const attempts = await prisma.frenchAttempt.findMany({
    where: { userId: user.id, status: "SCORED", skill: { in: ["COMPREHENSION_ORALE", "COMPREHENSION_ECRITE"] }, submittedAt: { not: null } },
    select: { itemId: true, submittedAt: true, response: true, item: { select: { title: true, payload: true, topicTag: true } } },
    orderBy: { submittedAt: "desc" },
    take: 300,
  });
  const book = mistakeBook(attempts.map((a) => ({ itemId: a.itemId, title: a.item.title, submittedAt: a.submittedAt!, response: a.response, payload: a.item.payload, testHref: a.item.topicTag === TEST_TOPIC ? `/practice/tests/${a.itemId}` : null })));
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-12">
      <h1 className="font-display text-3xl font-bold text-almi-ink">Mistake book</h1>
      <p className="text-sm text-almi-text">
        Every listening and reading question you got wrong the last time you met it, with the right answer and why. Review dates are spaced:
        {" "}{INTERVAL_DAYS.join(", ")} days after the latest miss, longer each time you miss it again. Answer it right in a later attempt and it leaves the book.
        For practice runs that never repeat an item you have already done, use the no-repeat links on the practice page.
      </p>
      <section>
        <h2 className="font-display text-lg font-semibold text-almi-ink">Due for review ({book.due.length})</h2>
        {book.due.length ? <List items={book.due} /> : <p className="mt-2 text-sm text-almi-text-muted">Nothing due today.</p>}
      </section>
      <section>
        <h2 className="font-display text-lg font-semibold text-almi-ink">Later ({book.later.length})</h2>
        {book.later.length ? <List items={book.later} /> : <p className="mt-2 text-sm text-almi-text-muted">Nothing scheduled.</p>}
      </section>
      <Link href="/practice" className="inline-block text-sm font-semibold text-almi-coral-text underline">← Practice</Link>
    </div>
  );
}

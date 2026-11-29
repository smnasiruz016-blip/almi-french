// RR-423 G4 · every Expression task of one exam's pack, grouped by the pack's own parts.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { CONTENT } from "@/lib/rr423/content";
import { packIntro, packUnits } from "@/lib/rr423/packs";
import { C2_NOTE, MODEL_LABEL, ORIGINAL, PACK_NOT_STORED, TRADEMARKS } from "@/lib/rr423/labels";
import { PackMarkdown } from "@/components/french/PackMarkdown";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
export const metadata = { title: "Expression tasks" };

export default async function PackListPage({ params }: { params: Promise<{ exam: string }> }) {
  await requireUser();
  const { exam } = await params;
  const e = CONTENT.exams.find((x) => slug(x.name) === exam);
  if (!e) notFound();
  const units = packUnits(e.name);
  const sections = [...new Set(units.map((u) => u.section))];
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-12">
      <h1 className="font-display text-3xl font-bold text-almi-ink">{e.name}: {units.length} Expression tasks with model answers</h1>
      <p className="text-sm text-almi-text">{PACK_NOT_STORED}</p>
      <p className="text-xs text-almi-text-muted">Model answers: {MODEL_LABEL}.</p>
      {e.name === "DALF C2" && <p className="rounded-xl border border-almi-bg-peach bg-almi-bg px-4 py-3 text-sm text-almi-ink" data-testid="c2-note">{C2_NOTE}</p>}
      {sections.map((s) => (
        <section key={s} className="space-y-2">
          <h2 className="font-display text-base font-semibold text-almi-ink" lang="fr">{s}</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {units.filter((u) => u.section === s).map((u) => (
              <li key={u.id}>
                <Link href={`/practice/packs/${exam}/${u.id}`} className="block rounded-xl border border-almi-bg-peach bg-almi-paper px-4 py-3 text-sm text-almi-ink hover:border-almi-accent" lang="fr">{u.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <details className="rounded-xl border border-almi-bg-peach bg-almi-bg px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-almi-ink">About this pack (format and model levels)</summary>
        <div className="mt-3"><PackMarkdown blocks={packIntro(e.name)} /></div>
      </details>
      <p className="text-xs text-almi-text-muted">{ORIGINAL} {TRADEMARKS}</p>
    </div>
  );
}

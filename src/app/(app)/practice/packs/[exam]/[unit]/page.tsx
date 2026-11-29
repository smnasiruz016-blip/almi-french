// RR-423 G4 · one Expression task. Before submit / reveal: the task only (for a DALF C2 recording: the pre-rendered recording, never
// its script). After: the pack's whole unit (models and notes), labelled as AlmiFrench estimates.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { CONTENT } from "@/lib/rr423/content";
import { packUnits } from "@/lib/rr423/packs";
import { c2Clip, servedUrl } from "@/lib/rr423/clip-for-item";
import { C2_NOTE, MODEL_LABEL, TRADEMARKS } from "@/lib/rr423/labels";
import { PackMarkdown } from "@/components/french/PackMarkdown";
import { PackTaskForm } from "@/components/french/PackTaskForm";
import { c2RecordingScripts } from "@/lib/rr423/c2";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
export const metadata = { title: "Expression task" };

export default async function PackUnitPage({ params }: { params: Promise<{ exam: string; unit: string }> }) {
  await requireUser();
  const { exam, unit } = await params;
  const e = CONTENT.exams.find((x) => slug(x.name) === exam);
  if (!e) notFound();
  const u = packUnits(e.name).find((x) => x.id === unit);
  if (!u) notFound();
  const audio = u.recording ? servedUrl(c2Clip(u.recording, c2RecordingScripts()[u.recording - 1] ?? "")) : null;
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">{e.name} · {u.part === "ecrit" ? "Expression écrite" : "Expression orale"}</p>
      <h1 className="font-display text-2xl font-bold text-almi-ink" lang="fr">{u.title}</h1>
      <p className="text-sm text-almi-text-muted" lang="fr">{u.section}</p>
      {e.name === "DALF C2" && <p className="rounded-xl border border-almi-bg-peach bg-almi-bg px-4 py-3 text-sm text-almi-ink" data-testid="c2-note">{C2_NOTE}</p>}
      <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-testid="pack-task">
        <h2 className="text-xs font-bold uppercase tracking-wider text-almi-text-muted">Task</h2>
        {u.recording && (
          <div className="mt-3" data-testid="c2-recording">
            {audio ? <audio controls preload="none" src={audio} className="w-full">Your browser does not support audio playback.</audio> : <p className="text-sm text-almi-coral-text">Audio unavailable.</p>}
            <p className="mt-1 text-xs text-almi-text-muted">In the exam you hear the recording twice. Its script is shown after you submit.</p>
          </div>
        )}
        <div className="mt-3"><PackMarkdown blocks={u.task} /></div>
      </section>
      <PackTaskForm unitId={u.id} modelLabel={MODEL_LABEL} writing={u.part === "ecrit"} />
      <Link href={`/practice/packs/${exam}`} className="inline-block text-sm font-semibold text-almi-coral-text underline">← All {e.name} tasks</Link>
      <p className="text-xs text-almi-text-muted">{TRADEMARKS}</p>
    </div>
  );
}

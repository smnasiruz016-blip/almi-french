// RR-483 · the exam-day facts panel: every line carries its official URL and the date it was checked (FRENCH_official_specs).
import { EXAM_DAY_FACTS } from "@/lib/rr483/official";

export function ExamDayFacts() {
  return (
    <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-testid="exam-day-facts">
      <h2 className="font-display text-lg font-semibold text-almi-ink">Exam-day facts</h2>
      <ul className="mt-3 space-y-2 text-sm text-almi-text">
        {EXAM_DAY_FACTS.map((f) => (
          <li key={f.text}>
            {f.text}{" "}
            <a href={f.url} target="_blank" rel="noopener noreferrer" className="break-all text-xs font-semibold text-almi-coral-text underline">Official source</a>
            <span className="text-xs text-almi-text-muted"> · checked on {f.checkedOn}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

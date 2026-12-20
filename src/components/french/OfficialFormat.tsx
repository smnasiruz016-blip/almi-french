// RR-483 · the official format of one exam version (counts, timers, word limits), read from src/lib/rr483/official.ts, with its
// official source and the date it was checked. Unconfirmed values are said to be unconfirmed, never filled in.
import type { ExamFormat } from "@/lib/rr483/official";
import { CHECKED_ON, SOURCES } from "@/lib/rr483/official";

const mmss = (s: number) => (s % 60 ? `${Math.floor(s / 60)} min ${s % 60}` : `${s / 60} min`);

export function OfficialFormat({ f }: { f: ExamFormat }) {
  return (
    <section className="mt-8" data-testid="official-format" data-format={f.key}>
      <h2 className="font-display text-lg font-semibold text-almi-ink">What {f.name} actually looks like</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[30rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-almi-bg-peach">
              <th className="py-2 pr-4 font-display font-semibold text-almi-ink">Épreuve</th>
              <th className="py-2 pr-4 font-display font-semibold text-almi-ink">Length</th>
              <th className="py-2 font-display font-semibold text-almi-ink">Time</th>
            </tr>
          </thead>
          <tbody>
            {f.objective.map((o) => (
              <tr key={o.code} className="border-b border-almi-bg-peach/60 align-top">
                <td className="py-2 pr-4 text-almi-text">{o.name}{o.note && <span className="block text-xs text-almi-text-muted">{o.note}</span>}</td>
                <td className="py-2 pr-4 text-almi-text">{/exercise/.test(o.name) ? "—" : `${o.items} questions`}</td>
                <td className="py-2 text-almi-text">{o.minutes} min</td>
              </tr>
            ))}
            <tr className="border-b border-almi-bg-peach/60 align-top">
              <td className="py-2 pr-4 text-almi-text">Expression écrite{f.writing.optional ? " (optional)" : ""}
                {f.writing.tasks.map((t) => (
                  <span key={t.label} className="block text-xs text-almi-text-muted">{t.label}: {t.task} — {t.max === null ? `${t.minIsApprox ? "about" : "at least"} ${t.min} words` : `${t.min}–${t.max} words`}{t.minutes ? ` (${t.minutes} min)` : ""}</span>
                ))}
              </td>
              <td className="py-2 pr-4 text-almi-text">{f.writing.tasks.length} task{f.writing.tasks.length > 1 ? "s" : ""}</td>
              <td className="py-2 text-almi-text">{f.writing.minutes >= 60 && f.writing.minutes % 60 ? `${Math.floor(f.writing.minutes / 60)} h ${f.writing.minutes % 60}` : `${f.writing.minutes} min`}</td>
            </tr>
            <tr className="border-b border-almi-bg-peach/60 align-top">
              <td className="py-2 pr-4 text-almi-text">Expression orale{f.speaking.optional ? " (optional)" : ""}
                {f.speaking.tasks.map((t) => (
                  <span key={t.label} className="block text-xs text-almi-text-muted">
                    {t.label}: {t.task}{t.totalSeconds ? ` — ${mmss(t.totalSeconds)}` : ""}{t.slotLabel ? `, ${t.slotLabel}` : ""}
                    {t.prepSeconds === null ? " · preparation not stated officially" : t.prepSeconds ? ` · ${mmss(t.prepSeconds)} preparation${t.prepBefore ? " before" : " included"}` : " · no preparation"}
                  </span>
                ))}
              </td>
              <td className="py-2 pr-4 text-almi-text">{f.speaking.tasks.length > 1 ? `${f.speaking.tasks.length} tasks` : "1 épreuve"}</td>
              <td className="py-2 text-almi-text">{typeof f.speaking.minutes === "number" ? `${f.speaking.minutes} min` : f.speaking.minutes}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <ul className="mt-2 space-y-0.5 text-xs text-almi-text-muted">
        {f.total && <li>Total: {f.total}.</li>}
        {f.notes.map((n) => <li key={n}>{n}</li>)}
        <li>Source: <a href={SOURCES[f.source]} target="_blank" rel="noopener noreferrer" className="break-all underline">{SOURCES[f.source]}</a> · checked on {CHECKED_ON}. Confirm your session&apos;s format with your exam centre.</li>
      </ul>
    </section>
  );
}

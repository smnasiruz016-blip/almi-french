// RR-483 · the official IRCC NCLC equivalence tables for TCF Canada and TEF Canada (tests after 10 December 2023), CO and CE coded
// separately, the TEF "Équivalence ancien score" note for Express Entry, and nothing for the 2019–2023 TEF chart (not confirmed).
// Values: src/lib/rr483/official.ts (FRENCH_official_specs_2026-12.md §3, IRCC pages read on 2026-12-18); the RR-483 gate checks
// that the engine tables (src/lib/french/nclc-tables.ts) equal them.
import type { Metadata } from "next";
import Link from "next/link";
import { ANCIEN_SCORE_NOTE, CHECKED_ON, IRCC_TCF, IRCC_TEF_ANCIEN, IRCC_TEF_POST_2023, NCLC_ESTIMATE_LABEL, SOURCES, TEF_2019_2023_UNCONFIRMED, type NclcRow } from "@/lib/rr483/official";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "NCLC tables for TCF Canada and TEF Canada (IRCC)",
  description: "The official IRCC score-to-NCLC tables for TCF Canada and TEF Canada, listening and reading coded separately, and the TEF ancien-score rule for Express Entry.",
  alternates: { canonical: `${SITE_URL}/nclc` },
};

const r = ([a, b]: [number, number]) => (a === b ? `${a}` : `${a}–${b}`);

function Table({ rows, caption, units }: { rows: NclcRow[]; caption: string; units: [string, string, string, string] }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[30rem] border-collapse text-left text-sm" data-testid="nclc-table">
        <caption className="pb-2 text-left text-xs text-almi-text-muted">{caption}</caption>
        <thead>
          <tr className="border-b border-almi-bg-peach">
            <th className="py-2 pr-3 font-display font-semibold text-almi-ink">NCLC</th>
            <th className="py-2 pr-3 font-display font-semibold text-almi-ink">CE (reading) {units[0]}</th>
            <th className="py-2 pr-3 font-display font-semibold text-almi-ink">EE (writing) {units[1]}</th>
            <th className="py-2 pr-3 font-display font-semibold text-almi-ink">CO (listening) {units[2]}</th>
            <th className="py-2 font-display font-semibold text-almi-ink">EO (speaking) {units[3]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.nclc} className="border-b border-almi-bg-peach/60">
              <td className="py-1.5 pr-3 font-semibold text-almi-ink">{x.nclc}</td>
              <td className="py-1.5 pr-3 text-almi-text">{r(x.ce)}</td>
              <td className="py-1.5 pr-3 text-almi-text">{r(x.ee)}</td>
              <td className="py-1.5 pr-3 text-almi-text">{r(x.co)}</td>
              <td className="py-1.5 text-almi-text">{r(x.eo)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function NclcPage() {
  return (
    <main className="mx-auto w-full min-w-0 max-w-3xl px-6 py-12">
      <h1 className="font-display text-3xl font-bold text-almi-ink">NCLC tables for TCF Canada and TEF Canada</h1>
      <p className="mt-3 text-sm text-almi-text">
        Immigration, Refugees and Citizenship Canada (IRCC) converts each skill score into a Niveau de compétence linguistique canadien (NCLC).
        These are IRCC&apos;s own tables. Any NCLC AlmiFrench shows from your practice is an {NCLC_ESTIMATE_LABEL}.
      </p>

      <section className="mt-8">
        <h2 className="font-display text-xl font-semibold text-almi-ink">TCF Canada</h2>
        <Table rows={IRCC_TCF} caption="One chart for every test date. Listening and reading bands are not the same (for example NCLC 8: reading from 499, listening from 503)." units={["/699", "/20", "/699", "/20"]} />
      </section>

      <section className="mt-8">
        <h2 className="font-display text-xl font-semibold text-almi-ink">TEF Canada · tests taken after 10 December 2023</h2>
        <Table rows={IRCC_TEF_POST_2023} caption="Scores 0–699 per skill." units={["/699", "/699", "/699", "/699"]} />
      </section>

      <section className="mt-8 rounded-2xl border border-almi-bg-peach bg-almi-paper p-5">
        <h2 className="font-display text-lg font-semibold text-almi-ink">TEF and Express Entry: the &quot;équivalence ancien score&quot;</h2>
        <p className="mt-2 text-sm text-almi-text" data-testid="ancien-note">{ANCIEN_SCORE_NOTE}</p>
        <Table rows={IRCC_TEF_ANCIEN} caption="Équivalence ancien score (the scale used before 30 September 2019): CE /300, EE /450, CO /360, EO /450." units={["/300", "/450", "/360", "/450"]} />
        <p className="mt-3 text-xs text-almi-text-muted" data-testid="pre2023-unconfirmed">{TEF_2019_2023_UNCONFIRMED}</p>
      </section>

      <ul className="mt-8 space-y-1 text-xs text-almi-text-muted">
        <li>Source: <a href={SOURCES["IRCC-EQ"]} target="_blank" rel="noopener noreferrer" className="break-all underline">IRCC test equivalency charts</a> · checked on {CHECKED_ON}.</li>
        <li>Source: <a href={SOURCES["IRCC-EE"]} target="_blank" rel="noopener noreferrer" className="break-all underline">IRCC Express Entry language test results</a> · checked on {CHECKED_ON}. Results must be less than 2 years old when you create your profile and when you apply.</li>
        <li>Confirm the current tables with IRCC before you rely on them.</li>
      </ul>
      <p className="mt-6 text-sm"><Link href="/which-french-test" className="font-semibold text-almi-coral-text underline">Which French test do you need? →</Link></p>
    </main>
  );
}

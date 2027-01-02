import type { Metadata } from "next";
import Link from "next/link";
import { SignupCta } from "@/components/TrialText";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Which French test do you need? TEF vs TCF vs DELF/DALF",
  description:
    "An honest guide to choosing the right French exam for your goal — Canada immigration (TEF/TCF), French citizenship (DELF B2), study in France, or a lifetime diploma. Mapped to CEFR and Canada's NCLC.",
  alternates: { canonical: `${SITE_URL}/which-french-test` },
};

type Row = { goal: string; exam: string; fact: string; sources?: { label: string; url: string }[] };

const ROWS: Row[] = [
  {
    goal: "Canada PR / Express Entry",
    exam: "TEF Canada or TCF Canada",
    fact: "NCLC 7 across all four skills = up to 50 bonus CRS points (with English at CLB 5+). IRCC does NOT accept DELF/DALF for PR.",
  },
  {
    goal: "Canada citizenship",
    exam: "TEF or TCF, DELF B1 or higher, or DALF",
    fact: "A lower bar: NCLC 4 or higher in speaking and listening, if you are 18 to 54. Here, unlike for PR, IRCC also lists DELF and DALF.",
    sources: [
      { label: "IRCC help centre", url: "https://ircc.canada.ca/english/helpcentre/answer.asp?qnum=568&top=5" },
      { label: "IRCC, accepted tests", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/canadian-citizenship/become-canadian-citizen/eligibility/language-proof/step-5.html" },
    ],
  },
  {
    goal: "Quebec immigration",
    exam: "TEFAQ or TCF-Québec, among others",
    fact: "The PEQ programme closed to new applications on 31 October 2026. For the skilled worker programme (PSTQ), Québec accepts TEFAQ, TEF, TEF Canada, TCF, TCF-Québec, TCF-Canada and DELF/DALF. Check the level you need with Québec.",
    sources: [
      { label: "Québec, accepted French tests", url: "https://www.quebec.ca/immigration/permanente/travailleurs-qualifies/programme-selection-travailleurs-qualifies/exigences/connaissance-francais" },
      { label: "Québec, PEQ", url: "https://www.quebec.ca/immigration/permanente/travailleurs-qualifies/programme-experience-quebecoise" },
    ],
  },
  {
    goal: "French citizenship / naturalisation",
    exam: "DELF B2 / DALF C1–C2 (since 1 Jan 2026), or TEF/TCF at B2",
    fact: "B2 — in both oral and written French — is the standard since 1 January 2026, alongside a new civic exam. DELF B1 is for the 10-year resident card; A2 for the multi-year residence permit.",
  },
  {
    goal: "Study in France",
    exam: "TCF DAP, or DELF B2 / DALF C1",
    fact: "Confirm the exact requirement with the university or Campus France.",
  },
  {
    goal: "A lifetime credential",
    exam: "DELF A1–B2 / DALF C1–C2",
    fact: "DELF and DALF diplomas are valid for life. TEF and TCF results expire after 2 years.",
  },
];

const CONFIRM =
  "Admission or registration is not a visa — confirm current rules with IRCC, MIFI, the French authority, or the university.";

export default function WhichFrenchTestPage() {
  const itemListLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Which French test do you need?",
    itemListElement: ROWS.map((r, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: `${r.goal} → ${r.exam}`,
    })),
  };

  return (
    <main className="px-6 py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListLd) }} />
      <div className="mx-auto max-w-4xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-almi-coral-text">ALMIFRENCH GUIDE</p>
        <h1 className="mt-3 font-display text-4xl font-bold text-almi-ink">
          Which French test do you need?
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-almi-text">
          French isn&apos;t one exam. The right test depends entirely on your goal — and the wrong
          one can mean zero immigration points or a diploma that doesn&apos;t count. Here is the
          honest version, mapped to CEFR and Canada&apos;s NCLC.
        </p>
        <p className="mt-4 text-sm text-almi-text">
          Applying for French citizenship? The required French level rose from B1 to B2 for
          applications filed from 1 January 2026 —{" "}
          <Link href="/french-level-for-citizenship-2026" className="font-semibold text-almi-coral-text hover:underline">
            what changed and who it affects
          </Link>
          .
        </p>

        <div className="mt-10 space-y-4">
          {ROWS.map((r) => (
            <div key={r.goal} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-6">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <h2 className="font-display text-lg font-semibold text-almi-ink">{r.goal}</h2>
                <span className="text-sm font-semibold text-almi-coral-text">{r.exam}</span>
              </div>
              <p className="mt-2 text-sm text-almi-text">{r.fact}</p>
              {r.sources ? (
                <p className="mt-2 text-xs text-almi-text-muted">
                  Checked on 2 January 2027:
                  {r.sources.map((s) => (
                    <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="ml-2 font-semibold text-almi-coral-text underline">{s.label}</a>
                  ))}
                </p>
              ) : null}
              <p className="mt-2 text-xs text-almi-text-muted">{CONFIRM}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-2xl border border-almi-bg-peach bg-almi-bg-peach/40 p-6 text-sm text-almi-text">
          <p className="font-semibold text-almi-ink">How the scoring differs</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li><strong>TEF</strong> — TEF Canada: each skill 0–699 → CEFR + NCLC. TEF IRN (France): out of 499, levels A1 to B2. No single pass %.</li>
            <li><strong>TCF</strong> — TCF Canada: Listening &amp; Reading up to 699, Speaking &amp; Writing /20 → CEFR + NCLC. TCF IRN (France) measures up to B2. No single pass %.</li>
            <li><strong>DELF / DALF C1</strong> — each skill /25, total /100; pass = 50/100 <em>and</em> at least 5/25 in every skill (the note éliminatoire).</li>
            <li><strong>DALF C2</strong> — two combined épreuves (oral, written), each /50; pass = 50/100 <em>and</em> at least 10/50 in each.</li>
          </ul>
        </div>

        <div className="mt-10 text-center">
          {/* RR-495: a signed-in learner is sent to practice, not to sign-up */}
          <SignupCta className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-almi-coral px-7 py-3 text-base font-semibold text-almi-ink hover:bg-almi-coral-deep" signedInLink={{ href: "/practice", label: "Go to practice →" }}>Practise free for your exam</SignupCta>
        </div>
      </div>
    </main>
  );
}

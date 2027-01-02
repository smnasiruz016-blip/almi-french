// Self-canonical explainer: France raised the naturalisation French level from
// B1 to B2 for applications filed from 1 Jan 2026 (Décret n° 2025-648 du 15
// juillet 2025), and added a civic exam. Verified against service-public.fr
// (F11926) and Légifrance (JORFTEXT000051900519).
//
// The civic exam comes from the official pages, read 2026-12-25: F39426 (nationality by
// decree) and F39530 (residence cards). F39426 says the exam does NOT concern
// nationality by declaration, so not marriage: never write that marriage needs it.
//
// The DELF/DALF and TEF/TCF exams themselves are unchanged — this is an
// acceptance-policy change. Requirement-not-guarantee framing throughout.

import type { Metadata } from "next";
import { SignupCta } from "@/components/TrialText";
import { SITE_URL } from "@/lib/site";
import { FRANCE_2026 } from "@/lib/rr483/official";

export const revalidate = false;

const URL = `${SITE_URL}/french-level-for-citizenship-2026`;
const TITLE = "France Raised the French Level for Citizenship — B1 to B2 (2026)";
const DESCRIPTION =
  "For French nationality applications filed from 1 January 2026, the required French level rose from B1 to B2 (oral and written), and a new civic exam was added for naturalisation — Décret n° 2025-648. What changed, who it affects, and which proof now counts.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: { title: TITLE, description: DESCRIPTION, url: URL, type: "article" },
};

const SERVICE_PUBLIC = "https://www.service-public.fr/particuliers/vosdroits/F11926";
const HAUTE_VIENNE = "https://www.haute-vienne.gouv.fr/Demarches/Naturalisation/FAQ2/Point-d-attention-sur-les-pieces-a-produire";
const CONSULATE = "https://vn.diplomatie.gouv.fr/fr/rehaussement-du-niveau-de-langue-pour-lacces-la-nationalite-francaise-par-le-mariage";
const LEGIFRANCE = "https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000051900519";

const FAQ = [
  {
    q: "What French level do you need for French citizenship in 2026?",
    a: "B2 on the CEFR scale, in both oral and written French, for naturalisation and declaration-by-marriage applications filed from 1 January 2026 (Décret n° 2025-648).",
  },
  {
    q: "Does DELF B1 still count for naturalisation?",
    a: "Not for applications filed from 2026. DELF B2, DALF C1–C2, or a TEF/TCF attestation at B2 is now required. A naturalisation application filed before 1 January 2026 is still judged on B1. A declaration by marriage counts from the day its file is complete: if it was completed only in 2026, B2 is needed. Check an older file with the authority handling it.",
  },
  {
    q: "Did the DELF/DALF or TEF/TCF exams change?",
    a: "The two tests made for residence and nationality did, in 2025: TEF IRN has a new format since 1 April 2025 (1 h 30 in all), and TCF IRN has longer listening and reading parts (25 questions each, 1 h 35 in all) and measures up to B2 since 12 May 2025. The rule of 1 January 2026 itself is about which level counts.",
  },
];

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 rounded-2xl border border-almi-bg-peach bg-almi-paper p-6">
      <h2 className="font-display text-lg font-semibold text-almi-ink">{title}</h2>
      <div className="mt-2 space-y-2 text-sm text-almi-text">{children}</div>
    </section>
  );
}

export default function CitizenshipFrenchLevelPage() {
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <main className="px-6 py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-almi-coral-text">ALMIFRENCH · FRANCE 2026</p>
        <h1 className="mt-3 font-display text-4xl font-bold text-almi-ink">
          France raised the French level for citizenship — B1 to B2
        </h1>
        <p className="mt-4 text-lg text-almi-text">
          For French nationality applications filed from 1 January 2026, the required level of French
          rose from B1 to B2 — in both speaking and writing — and a new civic exam was added for naturalisation. Here is
          what changed, who it affects, and which proof now counts. Meeting the level is a requirement,
          not a guarantee: it is one condition among several, and a language level is not the same as
          nationality.
        </p>

        {/* RR-483 · the France 2026 rules, one line per rule, each with its official URL and the date it was checked */}
        <section className="mt-6 rounded-2xl border border-almi-bg-peach bg-almi-paper p-6" data-testid="france-2026">
          <h2 className="font-display text-lg font-semibold text-almi-ink">France 2026 at a glance: A2, B1, B2</h2>
          <ul className="mt-3 space-y-2 text-sm text-almi-text">
            {FRANCE_2026.map((x) => (
              <li key={x.text}>
                {x.text}{" "}
                <a href={x.url} target="_blank" rel="noopener noreferrer" className="break-all text-xs font-semibold text-almi-coral-text underline">{x.url}</a>
                <span className="text-xs text-almi-text-muted"> · checked on {x.checkedOn}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-almi-text-muted">A language level is one condition among several. Confirm your own case with the préfecture.</p>
        </section>

        <Card title="What changed">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              The French level required for naturalisation, reintegration, and declaration of nationality
              by marriage rose from <strong>B1 to B2</strong> on the CEFR scale.
            </li>
            <li>
              B2 is required in <strong>both oral and written French</strong>.
            </li>
            <li>
              A new <strong>civic exam</strong>{" "}was added for naturalisation and reintegration, covering knowledge of French
              history, culture and society. It does not apply to nationality by declaration, for example by marriage.
            </li>
            <li>
              Legal basis:{" "}
              <a href={LEGIFRANCE} target="_blank" rel="noopener noreferrer" className="font-semibold text-almi-coral-text hover:underline">
                Décret n° 2025-648 du 15 juillet 2025
              </a>
              .
            </li>
          </ul>
        </Card>

        <Card title="From when — the filing-date rule">
          <p>
            The B2 requirement applies to naturalisation and reintegration applications <strong>filed
            from 1 January 2026</strong>, and to declarations of nationality by marriage subscribed from
            that date.
          </p>
          <p>
            A naturalisation application filed <strong>before 1 January 2026</strong>{" "}is still judged on B1. A
            declaration by marriage counts from the day its file is <strong>complete</strong>: a file sent in 2025 but
            completed in 2026 needs B2. If you applied earlier, check your file with the authority handling it.
          </p>
          <p className="text-xs text-almi-text-muted">
            Sources, read on 2 January 2027:{" "}
            <a href={HAUTE_VIENNE} target="_blank" rel="noopener noreferrer" className="font-semibold text-almi-coral-text underline">Prefecture of Haute-Vienne</a>{" "}and{" "}
            <a href={CONSULATE} target="_blank" rel="noopener noreferrer" className="font-semibold text-almi-coral-text underline">French consular service in Vietnam</a>.
          </p>
        </Card>

        <Card title="Who is affected">
          <p>
            Applicants for naturalisation or reintegration, and people acquiring French nationality by
            marriage, whose application is filed from 1 January 2026.
          </p>
        </Card>

        <Card title="What proof now counts">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              A recognised French qualification or test attestation at <strong>B2 or above</strong>:{" "}
              <strong>DELF B2</strong>, <strong>DALF C1 / C2</strong> (lifetime diplomas), or a{" "}
              <strong>TEF / TCF</strong> attestation showing B2 (e.g. TEF/TCF for naturalisation).
            </li>
            <li><strong>DELF B1 no longer suffices</strong> for applications filed from 2026.</li>
            <li>Confirm the exact list of accepted proofs with the French authority before you book an exam.</li>
          </ul>
        </Card>

        <Card title="The civic exam">
          <p>
            For <strong>naturalisation and reintegration</strong>, you must also pass a civic exam. It has{" "}
            <strong>40 multiple-choice questions</strong>{" "}in French, lasts <strong>45 minutes at most</strong>, and you
            need <strong>32 right answers</strong>{" "}to pass. You register at a centre approved by the Paris
            Île-de-France chamber of commerce or by France Éducation international.
          </p>
          <p className="mt-3">
            It covers four areas: French history; the principles, symbols and institutions of the Republic;
            the rights and duties of a French citizen; and France&apos;s place in Europe and the world.
          </p>
          <p className="mt-3">
            It does <strong>not</strong>{" "}apply to nationality by declaration, for example by marriage. You can be
            exempt if a disability or your health makes the assessment impossible; you need a medical certificate.
          </p>
          <p className="mt-3">
            A first multi-year residence permit and a first resident card have their own version of the civic exam.
            Renewals and people over 65 are not concerned.
          </p>
          <p className="mt-3 text-xs text-almi-text-muted">
            Sources, checked on 25 December 2026:{" "}
            <a href="https://www.service-public.gouv.fr/particuliers/vosdroits/F39426" target="_blank" rel="noopener noreferrer" className="font-semibold text-almi-coral-text underline">civic exam for nationality (F39426)</a>{" "}and{" "}
            <a href="https://www.service-public.gouv.fr/particuliers/vosdroits/F39530" target="_blank" rel="noopener noreferrer" className="font-semibold text-almi-coral-text underline">civic exam for residence cards (F39530)</a>.
          </p>
        </Card>

        <Card title="The nationality tests changed in 2025">
          <p>
            The rule of 1 January 2026 is about which level counts. But the two tests made for residence and
            nationality got a new format before it: <strong>TEF IRN</strong> since 1 April 2025 (1 h 30 in all)
            and <strong>TCF IRN</strong> since 12 May 2025 (listening and reading of 25 questions each, 1 h 35
            in all). Both now measure up to B2, so prepare with material made for the new format. Sources:{" "}
            <a href="https://www.lefrancaisdesaffaires.fr/en/tef-irn-changes-on-april-1-2025/" target="_blank" rel="noopener noreferrer" className="font-semibold text-almi-coral-text underline">CCI Paris, TEF IRN</a>{" "}and{" "}
            <a href="https://www.france-education-international.fr/actualites/nouveautes-tcf-irn" target="_blank" rel="noopener noreferrer" className="font-semibold text-almi-coral-text underline">France Éducation international, TCF IRN</a>{" "}(checked on 2 January 2027).
          </p>
        </Card>

        <Card title="Not the same as a residence permit">
          <p>
            Residence-permit French levels are separate requirements, and the B2 nationality rule does
            not change them — but they moved on the same day. Since 1 January 2026, a non-European
            national applying for a <em>first</em> multi-year residence permit must show A2, and a{" "}
            <em>first</em> 10-year resident card requires B1. That came from Décret n° 2025-647, the
            sibling of the 2025-648 decree that raised naturalisation to B2, so all of this arrived
            together. Confirm your own case with your préfecture.
          </p>
        </Card>

        <div className="mt-8 rounded-2xl border border-almi-bg-peach bg-almi-bg-peach/40 p-6 text-sm text-almi-text">
          <p className="font-semibold text-almi-ink">Before you act</p>
          <p className="mt-2">
            Meeting B2 is a requirement, not a guarantee. A language level is not the same as nationality,
            and other conditions apply. Always confirm the current rules with the official sources:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <a href={SERVICE_PUBLIC} target="_blank" rel="noopener noreferrer" className="font-semibold text-almi-coral-text hover:underline">
                service-public.fr — French level for nationality (F11926)
              </a>
            </li>
            <li>
              <a href={LEGIFRANCE} target="_blank" rel="noopener noreferrer" className="font-semibold text-almi-coral-text hover:underline">
                Légifrance — Décret n° 2025-648 du 15 juillet 2025
              </a>
            </li>
          </ul>
        </div>

        <div className="mt-10">
          <h2 className="font-display text-xl font-semibold text-almi-ink">Common questions</h2>
          <div className="mt-4 space-y-4">
            {FAQ.map((f) => (
              <div key={f.q}>
                <p className="text-sm font-semibold text-almi-ink">{f.q}</p>
                <p className="mt-1 text-sm text-almi-text">{f.a}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="mt-10 text-xs text-almi-text-muted">
          25% of AlmiWorld income supports the Shamool Foundation&apos;s free school in Lahore — free
          education and a daily meal for underprivileged children.
        </p>

        <div className="mt-6 text-center">
          {/* RR-495: a signed-in learner is sent to practice, not to sign-up */}
          <SignupCta className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-almi-coral px-7 py-3 text-base font-semibold text-almi-ink hover:bg-almi-coral-deep" signedInLink={{ href: "/practice", label: "Go to practice →" }}>Practise free for DELF B2, TEF or TCF</SignupCta>
        </div>
      </div>
    </main>
  );
}

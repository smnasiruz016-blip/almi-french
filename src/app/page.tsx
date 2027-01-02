import type { Metadata } from "next";
import Link from "next/link";
import { HeroAccountLine } from "@/components/HeroAccountLine";
import { SignupCta, TrialText } from "@/components/TrialText";
import { SITE_URL } from "@/lib/site";
import { CEFR_LEVELS, CEFR_LABEL } from "@/lib/french/cefr";
import { COURSE_ABOUT, COURSE_IN, COURSE_LINE, COURSE_TITLE, ONLY_A1 } from "@/lib/teach/inside";
import { CourseLink } from "@/components/CourseLink";

export const metadata: Metadata = {
  // Homepage self-brands; absolute opts out of the layout's "%s · AlmiFrench" template.
  title: { absolute: "French Exam Practice — TEF, TCF, DELF, DALF | AlmiFrench" },
  description:
    "TEF, TCF, DELF and DALF practice on their real scales — Canada, Québec, naturalisation, study. Honest per-skill readiness (NCLC/CEFR), never a fake score.",
  alternates: { canonical: SITE_URL },
};

const EXAM_FAMILIES = [
  { tag: "TEF", line: "TEF Canada · TEFAQ / TEF Québec · TEF IRN (naturalisation) · TEF Études" },
  { tag: "TCF", line: "TCF Canada · TCF Québec · TCF Naturalisation (IRN) · TCF DAP · TCF Tout Public" },
  { tag: "DELF / DALF", line: "DELF A1–B2 · DALF C1–C2 — lifetime diplomas" },
];

const SKILLS = [
  { fr: "Compréhension de l'oral", en: "Listening", tier: "Auto-marked · Free" },
  { fr: "Compréhension écrite", en: "Reading", tier: "Auto-marked · Free" },
  { fr: "Expression écrite", en: "Writing", tier: "AI feedback · Pro" },
  { fr: "Expression orale", en: "Speaking", tier: "AI feedback · Pro" },
];

const VALUE_PROPS = [
  {
    title: "Built around the real exam formats",
    body: "Practise the same task types as TEF, TCF, DELF and DALF — reading and listening layouts, written and spoken prompts — built to mirror the real exam, never copied from the test-makers.",
  },
  {
    title: "Honest scores on the real scale",
    body: "Each exam is scored differently, so we estimate on its own scale and map it to CEFR — and to Canada's NCLC for immigration. Ranges, not an invented precise overall.",
  },
  {
    title: "The right test for your goal",
    body: "Use the \"which French test do you need?\" guide: TEF/TCF for Canadian permanent residence (IRCC does not accept DELF for it), B2 for French citizenship (DELF B2, or TCF/TEF at B2), DELF/DALF for a lifetime diploma.",
  },
  {
    title: "Giving back with every attempt",
    body: "25% of all AlmiWorld income supports the Shamool Foundation's free school in Lahore — free education and a daily meal for underprivileged children.",
  },
];

// Illustrative sample TEF (Canada) report shown in the hero. TEF scores each skill
// on its own scale, mapped to Canada's NCLC (and CEFR) — there is NO single overall
// score; for immigration what counts is the WEAKEST skill's NCLC. These numbers are
// an example only; the card is clearly labelled a sample — never a real candidate,
// never a real TEF score.
const SAMPLE_TEF: { name: string; nclc: number }[] = [
  { name: "Compréhension de l'oral", nclc: 8 },
  { name: "Compréhension écrite", nclc: 7 },
  { name: "Expression écrite", nclc: 7 },
  { name: "Expression orale", nclc: 8 },
];
const TEF_NCLC_MAX = 10;

function TefCardMockup() {
  const lowest = Math.min(...SAMPLE_TEF.map((s) => s.nclc));
  return (
    <div className="relative mx-auto w-full max-w-sm">
      <div className="rounded-3xl border border-almi-bg-peach bg-almi-paper p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-wider text-almi-text-muted">Sample TEF report</p>
          <span className="rounded-full bg-almi-bg-peach px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-almi-ink">Sample</span>
        </div>

        {/* No single overall — the weakest skill is what counts for immigration */}
        <div className="mt-4 flex items-end justify-between rounded-2xl bg-almi-coral/10 px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-almi-text-muted">Lowest skill · counts for immigration</p>
            <p className="mt-0.5 text-4xl font-bold leading-none text-almi-coral-text">NCLC {lowest}</p>
          </div>
          <span className="rounded-full bg-almi-teal/15 px-3 py-1 text-sm font-bold text-almi-teal-text">≈ CEFR B2</span>
        </div>

        <ul className="mt-4 space-y-2.5">
          {SAMPLE_TEF.map((s) => (
            <li key={s.name}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-almi-ink">{s.name}</span>
                <span className="font-semibold text-almi-ink">NCLC {s.nclc}</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-almi-bg-peach">
                <div className="h-full rounded-full bg-almi-coral" style={{ width: `${(s.nclc / TEF_NCLC_MAX) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-4 rounded-xl border border-almi-bg-peach bg-almi-bg px-4 py-3">
          <p className="text-xs font-bold uppercase tracking-wider text-almi-teal-text">Honest feedback · Expression écrite</p>
          <p className="mt-1 text-sm text-almi-text">
            Solid, but NCLC 7 across all four skills is the bar for the CRS bonus — lift writing off the floor to secure it.
          </p>
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-almi-text-muted">Illustrative example — not a real TEF score.</p>
    </div>
  );
}

export default function HomePage() {
  return (
    <main>
      <div className="mx-auto max-w-6xl px-6 pt-4">
        <CourseLink />
      </div>
      {/* Hero */}
      <section className="px-6 pt-16 pb-12">
        <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-almi-coral-text">
              ALMIFRENCH · TEF · TCF · DELF · DALF PRACTICE
            </p>
            <h1 className="mt-4 font-display text-4xl font-bold text-almi-ink sm:text-5xl">
              Practise the French exams with honest AI feedback.
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-almi-text">
              Real task formats for TEF, TCF, DELF and DALF — all four skills, every CEFR level
              (A1–C2) — with an honest estimate mapped to CEFR and Canada&apos;s NCLC, so you know
              which test you need and where you stand.
            </p>
            <div className="mt-7 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              {/* RR-483c: the signup button only for a signed-out visitor (the account line beside it says "Go to practice") */}
              <SignupCta
                className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-almi-coral px-7 py-3 text-base font-semibold text-almi-ink hover:bg-almi-coral-deep"
                signedInLink={null}
              >
                Practise free
              </SignupCta>
              {/* RR-483: a signed-in learner never sees "Log in" here either (/api/me) */}
              <HeroAccountLine />
            </div>
            <p className="mt-5 text-xs text-almi-text-muted">
              {/* RR-483c: a signed-in learner never sees the free-48-hours offer (/api/me) */}
              <TrialText
                signedOut="Free for 48 hours, no card. Then $15/month · cancel anytime · Listening & Reading free · Original French material, never copied"
                signedIn="$15/month · cancel anytime · Listening & Reading free · Original French material, never copied"
              />
            </p>
          </div>

          {/* Illustrative TEF sample card */}
          <TefCardMockup />
        </div>

        {/* exam family chips */}
        <div className="mx-auto mt-10 grid max-w-4xl gap-3 sm:grid-cols-3">
          {EXAM_FAMILIES.map((f) => (
            <div key={f.tag} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5">
              <p className="font-display text-sm font-bold uppercase tracking-wide text-almi-coral-text">{f.tag}</p>
              <p className="mt-2 text-sm text-almi-text">{f.line}</p>
            </div>
          ))}
        </div>
      </section>

      {COURSE_IN && (
        <section className="border-t border-almi-bg-peach px-6 py-12" data-testid="course">
          <div className="mx-auto max-w-3xl rounded-3xl border border-almi-bg-peach bg-almi-paper p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-almi-ink">{COURSE_TITLE}</h2>
            <p className="mt-3 text-base text-almi-text">{COURSE_ABOUT}</p>
            <h3 className="mt-6 font-display text-lg font-semibold text-almi-ink">New to French? Start from the beginning.</h3>
            <p className="mt-3 text-base text-almi-text">{COURSE_LINE}. A short placement test shows you where to start.</p>
            <p className="mt-2 text-sm text-almi-text-muted">{ONLY_A1}</p>
            <Link href="/learn" className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-full border border-almi-coral/60 px-6 py-2.5 text-sm font-semibold text-almi-ink hover:bg-almi-coral/10">
              Open the course
            </Link>
          </div>
        </section>
      )}

      {/* Philosophy */}
      <section className="border-t border-almi-bg-peach bg-almi-paper px-6 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center font-display text-3xl font-semibold text-almi-ink">
            An honest estimate, and the right test for your goal.
          </h2>
          <p className="mt-5 text-base text-almi-text">
            French isn&apos;t one exam. For Canadian permanent residence it&apos;s TEF Canada or TCF Canada (IRCC does
            not accept DELF for it). For French citizenship it&apos;s B2: DELF B2, or TCF or TEF at B2. For a lifetime diploma it&apos;s
            DELF or DALF. Each is scored differently — so AlmiFrench gives you an honest estimate on
            the real scale for your exam, mapped to CEFR (and NCLC for Canada), and points you to the
            test your goal actually needs. Then confirm with the official body.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              href="/which-french-test"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-almi-ink/15 px-6 py-2.5 text-sm font-semibold text-almi-ink hover:bg-almi-bg-peach/50"
            >
              Which French test do you need? →
            </Link>
            <Link
              href="/french-level-for-citizenship-2026"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-almi-ink/15 px-6 py-2.5 text-sm font-semibold text-almi-ink hover:bg-almi-bg-peach/50"
            >
              Citizenship French level: B1 → B2 (2026) →
            </Link>
          </div>
        </div>
      </section>

      {/* Modules */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-center font-display text-3xl font-semibold text-almi-ink">The four skills</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-base text-almi-text-muted">
            Listening and Reading are auto-marked and free to practise. Writing and Speaking are
            graded with honest AI feedback against the official criteria for your exam and level.
          </p>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2">
            {SKILLS.map((s) => (
              <li key={s.en} className="flex flex-col rounded-2xl border border-almi-bg-peach bg-almi-paper p-6">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-lg font-semibold text-almi-ink">{s.fr}</h3>
                  <span className="text-xs text-almi-text-muted">{s.tier}</span>
                </div>
                <p className="mt-1 text-sm text-almi-text-muted">{s.en}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Levels */}
      <section className="border-t border-almi-bg-peach bg-almi-bg-peach/40 px-6 py-16">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-center font-display text-3xl font-semibold text-almi-ink">
            Six levels, A1 to C2
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-base text-almi-text-muted">
            Choose your exam and one of its levels, and every module runs at that standard. DELF covers A1 to B2, DALF C1 and C2.
          </p>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CEFR_LEVELS.map((v) => (
              <li key={v} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5">
                <h3 className="text-base font-semibold text-almi-ink">{CEFR_LABEL[v]}</h3>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Value props */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-5xl">
          <ul className="grid gap-4 sm:grid-cols-2">
            {VALUE_PROPS.map((v) => (
              <li key={v.title} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-6">
                <h3 className="font-display text-lg font-semibold text-almi-ink">{v.title}</h3>
                <p className="mt-2 text-sm text-almi-text">{v.body}</p>
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-8 max-w-2xl text-center text-sm text-almi-text-muted">
            Admission or registration is not a visa — confirm current rules with IRCC, MIFI, the
            French authority, or your university.
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section className="border-t border-almi-bg-peach bg-almi-paper px-6 py-16">
        <div className="mx-auto max-w-xl text-center">
          <h2 className="font-display text-3xl font-semibold text-almi-ink">Simple, honest pricing</h2>
          <p className="mt-3 text-base text-almi-text">
            <TrialText
              signedOut="Try free for 48 hours, no card. Then $15/month. Cancel anytime. Listening & Reading practice is free; the free 48 hours also include one AI-scored Writing and one AI-scored Speaking, and unlimited AI feedback is Pro."
              signedIn="$15/month. Cancel anytime. Listening & Reading practice is free, and unlimited AI feedback is Pro."
            />
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <SignupCta
              className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-almi-coral px-7 py-3 text-base font-semibold text-almi-ink hover:bg-almi-coral-deep"
              signedInLink={{ href: "/practice", label: "Go to practice →" }}
            >
              Practise free
            </SignupCta>
            <Link
              href="/pricing"
              className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-almi-ink/15 px-6 py-3 text-base font-semibold text-almi-ink hover:bg-almi-bg-peach/50"
            >
              See pricing
            </Link>
          </div>
        </div>
      </section>

      {/* Q&A */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="font-display text-3xl font-semibold text-almi-ink">Questions, answered</h2>
          <dl className="mt-8 space-y-6">
            {[
              {
                q: "How much does it cost?",
                signedOut: "Try free for 48 hours, no card. Then $15/month. Cancel anytime. Listening and Reading practice is free; the free 48 hours also include one AI-scored Writing and one AI-scored Speaking, and unlimited AI feedback is part of Pro.",
                signedIn: "$15/month. Cancel anytime. Listening and Reading practice is free, and unlimited AI feedback is part of Pro.",
              },
              {
                q: "Which French exams do you cover?",
                signedOut: "TEF, TCF, DELF and DALF, across every CEFR level.",
                signedIn: "TEF, TCF, DELF and DALF, across every CEFR level.",
              },
              {
                q: "Are the Writing and Speaking scores official?",
                signedOut: "No. They are AI criteria-based estimates to guide your preparation — only the official bodies award real results.",
                signedIn: "No. They are AI criteria-based estimates to guide your preparation — only the official bodies award real results.",
              },
              {
                q: "Do I need an account?",
                signedOut: "Yes — create a free account to practise Listening and Reading; your first 48 hours, with no card, also include one AI-scored Writing and one AI-scored Speaking.",
                signedIn: "Yes, and you are signed in: Listening and Reading practice is free.",
              },
              {
                q: "Can I cancel?",
                signedOut: "Yes, anytime, from your account. There is no card trial: the 48 free hours need no card, and $15 is charged only when you subscribe.",
                signedIn: "Yes, anytime, from your account. $15 is charged only when you subscribe.",
              },
            ].map((item) => (
              <div key={item.q} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-6">
                <dt className="font-semibold text-almi-ink">{item.q}</dt>
                {/* RR-483c: the answer by sign-in state (/api/me): a signed-in learner never reads the free-48-hours offer */}
                <dd className="mt-2 text-sm text-almi-text"><TrialText signedOut={item.signedOut} signedIn={item.signedIn} /></dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 text-center">
            <SignupCta className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-almi-coral px-7 py-3 text-base font-semibold text-almi-ink hover:bg-almi-coral-deep" signedInLink={{ href: "/practice", label: "Go to practice →" }}>
              Create your account
            </SignupCta>
          </div>
        </div>
      </section>
    </main>
  );
}

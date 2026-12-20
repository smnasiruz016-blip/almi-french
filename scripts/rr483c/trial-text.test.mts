// RR-483c · offline proof: a signed-in learner never sees "Try free for 48 hours" (or any free-48-hours call to action) on the
// home page or in the header (the CELPIP way, almi-celpip #32). No database, no network.
//   npx tsx scripts/rr483c/trial-text.test.mts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TRIAL_WORDS, trialTextFor, signupCtaFor } from "../../src/lib/billing/trial-text";

let passed = 0, failed = 0;
const t = (name: string, fn: () => void) => {
  try { fn(); passed++; console.log(`  PASS  ${name}`); }
  catch (e) { failed++; process.exitCode = 1; console.log(`  FAIL  ${name}\n        ${String((e as Error).message).split("\n")[0]}`); }
};
const read = (f: string) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const isComment = (l: string) => /^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l);

t("the trial words: signed out only; signed in and before /api/me answers they are never shown", () => {
  const x = { signedOut: "Try free for 48 hours, no card.", signedIn: "$12/month." };
  assert.equal(trialTextFor(false, x), x.signedOut);
  assert.equal(trialTextFor(true, x), x.signedIn);
  assert.equal(trialTextFor(null, x), x.signedIn);
});
t("a /signup button: signed out only; signed in it becomes the given link; unknown: nothing", () => {
  assert.equal(signupCtaFor(false, null), "signup");
  assert.equal(signupCtaFor(true, { href: "/practice", label: "Go to practice →" }), "signedIn");
  assert.equal(signupCtaFor(true, null), "nothing");
  assert.equal(signupCtaFor(null, { href: "/practice", label: "x" }), "nothing");
});

// ── the home page: every trial line goes through <TrialText>, and its signed-in words carry no trial ──
const home = read("src/app/page.tsx");
t("home page: no trial words outside a <TrialText signedOut=…> (or an FAQ item's signedOut answer)", () => {
  const bare = home.split("\n").map((l, i) => [l, i + 1] as const)
    .filter(([l]) => TRIAL_WORDS.test(l) && !isComment(l) && !/^\s*signedOut[=:]/.test(l))
    .map(([l, n]) => `page.tsx:${n}: ${l.trim().slice(0, 80)}`);
  assert.deepEqual(bare, [], `${bare.length} bare: ${bare.join(" | ")}`);
});
t("home page: every signedIn text is free of trial words", () => {
  const ins = [...home.matchAll(/^\s*signedIn[=:]\s*(?:\{?)"([^"]*)"/gm)].map((m) => m[1]);
  assert.ok(ins.length >= 5, `expected the signed-in texts, found ${ins.length}`);
  const bad = ins.filter((s) => TRIAL_WORDS.test(s));
  assert.deepEqual(bad, []);
});
t("home page: the FAQ draws its answers through <TrialText>", () => {
  assert.ok(/<TrialText signedOut=\{item\.signedOut\} signedIn=\{item\.signedIn\} \/>/.test(home) && !/\{item\.a\}/.test(home));
});
t("home page: no bare /signup button (Practise free / Create your account wait for /api/me)", () => {
  assert.ok(!/<Link[^>]*href="\/signup"/.test(home.replace(/\n\s*/g, " ")), "a <Link href=\"/signup\"> is drawn for every visitor");
  assert.ok((home.match(/<SignupCta\b/g) ?? []).length >= 3);
});

// ── the header: its signup button is drawn only once /api/me says signed out, and carries no trial words ──
t("header: the Start practising free button only when signed out (desktop and mobile), no trial words", () => {
  for (const f of ["src/components/HeaderAuthNav.tsx", "src/components/HeaderMobileMenu.tsx"]) {
    const s = read(f);
    assert.ok(/signedIn !== false \? null :/.test(s), `${f} draws the signup button before /api/me says signed out`);
  }
  for (const f of ["src/components/header-nav.ts", "src/components/GlobalHeader.tsx", "src/components/HeaderAuthNav.tsx", "src/components/HeaderMobileMenu.tsx", "src/components/HeroAccountLine.tsx"]) {
    const bad = read(f).split("\n").filter((l) => TRIAL_WORDS.test(l) && !isComment(l));
    assert.deepEqual(bad, [], `${f}: ${bad.join(" | ")}`);
  }
});
t("pricing page: the heading has a signed-in version without the offer", () => {
  assert.ok(/<h1[^>]*>\{user \? "\$12\/month\. Cancel anytime\." :/.test(read("src/app/pricing/page.tsx")));
});

console.log(`\nRR-483c trial text: ${passed} passed, ${failed} failed`);

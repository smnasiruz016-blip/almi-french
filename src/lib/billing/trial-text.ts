// RR-483c · a signed-in learner never sees "Try free for 48 hours", or any free-48-hours call to action, on the home page or in
// the header (owner, 20 Dec 2026, "the CELPIP way": almi-celpip #32). Public pages are static, so the page asks /api/me (the same
// probe as the header, useSignedIn) and shows the signed-out words only once the answer is "signed out". Signed in, or before
// the answer, it shows the signed-in words, which carry no trial.
export const TRIAL_WORDS = /48 hours|48 free hours|48h\b|free for 48|Try free/i;

/** What a page shows for this sign-in state (null = /api/me has not answered yet). */
export function trialTextFor(signedIn: boolean | null, text: { signedOut: string; signedIn: string }): string {
  return signedIn === false ? text.signedOut : text.signedIn;
}

/** A /signup call to action: drawn only once /api/me says "signed out"; signed in it becomes the given link (or nothing). */
export function signupCtaFor(signedIn: boolean | null, signedInLink: { href: string; label: string } | null): "signup" | "signedIn" | "nothing" {
  if (signedIn === false) return "signup";
  if (signedIn === true && signedInLink) return "signedIn";
  return "nothing";
}

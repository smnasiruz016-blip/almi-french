"use client";

// RR-483c · text that carries the free-48-hours offer (the CELPIP way, almi-celpip #32). Asks /api/me through useSignedIn (the
// header's probe) and shows `signedOut` only once the answer is "signed out". Signed in, or before the answer, it shows
// `signedIn`, which has no trial words, so a signed-in learner never sees them, not even for a moment.
import Link from "next/link";
import { useSignedIn } from "./useSignedIn";
import { signupCtaFor, trialTextFor } from "@/lib/billing/trial-text";

export function TrialText({ signedOut, signedIn }: { signedOut: string; signedIn: string }) {
  const state = useSignedIn();
  return <>{trialTextFor(state, { signedOut, signedIn })}</>;
}

/** A /signup button ("Practise free", "Create your account"): drawn only for a signed-out visitor. Signed in it becomes
 *  `signedInLink` (e.g. "Go to practice →"), or nothing when that is null. Before /api/me answers: nothing. */
export function SignupCta({ className, children, signedInLink }: { className: string; children: string; signedInLink: { href: string; label: string } | null }) {
  const state = useSignedIn();
  const what = signupCtaFor(state, signedInLink);
  if (what === "signup") return <Link href="/signup" className={className}>{children}</Link>;
  if (what === "signedIn" && signedInLink) return <Link href={signedInLink.href} className={className}>{signedInLink.label}</Link>;
  return null;
}

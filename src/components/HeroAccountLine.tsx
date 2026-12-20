"use client";

// RR-483 · the home hero's account line, by sign-in state (/api/me via useSignedIn). Signed out: "Already have an account? Log in".
// Signed in: a link to practice. Unknown (before /api/me answers): nothing, so a signed-in learner never sees "Log in".
import Link from "next/link";
import { useSignedIn } from "./useSignedIn";

export function HeroAccountLine() {
  const signedIn = useSignedIn();
  if (signedIn === null) return <span className="min-h-[20px] text-sm" aria-hidden />;
  if (signedIn)
    return (
      <span className="text-sm text-almi-text-muted">
        You are signed in.{" "}
        <Link href="/practice" className="font-semibold text-almi-ink hover:underline">Go to practice →</Link>
      </span>
    );
  return (
    <span className="text-sm text-almi-text-muted">
      Already have an account?{" "}
      <Link href="/login" className="font-semibold text-almi-ink hover:underline">Log in →</Link>
    </span>
  );
}

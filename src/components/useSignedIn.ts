"use client";

// RR-450 · whether the visitor is signed in, for the header (AlmiNorwegian RR-443). One request to /api/me per page
// load, shared by the desktop nav and the mobile menu. Until it answers (and on the server) the answer is "signed out",
// which matches the static HTML, so there is no hydration mismatch; the links swap once it answers.
import { useEffect, useState } from "react";

let probe: Promise<boolean> | null = null;

function ask(): Promise<boolean> {
  probe ??= fetch("/api/me", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : { loggedIn: false }))
    .then((d: { loggedIn?: unknown }) => d.loggedIn === true)
    .catch(() => false);
  return probe;
}

/** RR-483: null = not known yet. Until /api/me answers, the header shows NEITHER "Log in" NOR "Account", so a signed-in
 *  learner never sees "Log in" (RR-450 showed it for ~0.4 s before the answer came). */
export function useSignedIn(): boolean | null {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    void ask().then((v) => {
      if (alive) setSignedIn(v);
    });
    return () => {
      alive = false;
    };
  }, []);
  return signedIn;
}

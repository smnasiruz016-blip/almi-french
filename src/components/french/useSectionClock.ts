"use client";

// RR-483 · the countdown standard for a timed section, shared by the writing section (and usable by any section):
//   - the DEADLINE is saved in this browser with the section's work, so a reload keeps the clock and the work;
//   - on return: "choose" (Resume / Start new) while time is left, "expired" (ask first) when it ran out while the learner was away;
//   - the section ends at zero ("ended"): the page locks the work; nothing is submitted without the learner's say.
import { useCallback, useEffect, useState } from "react";

export type ClockPhase = "boot" | "choose" | "expired" | "running" | "ended";
type Saved<T> = { deadline: number; startedAt: number; data: T };

function read<T>(key: string): Saved<T> | null {
  try {
    const s = JSON.parse(localStorage.getItem(key) ?? "null") as Saved<T> | null;
    return s && typeof s.deadline === "number" ? s : null;
  } catch {
    return null;
  }
}

export function useSectionClock<T>(key: string, minutes: number, empty: T) {
  const [phase, setPhase] = useState<ClockPhase>("boot");
  const [saved, setSaved] = useState<Saved<T> | null>(null);
  const [data, setDataState] = useState<T>(empty);
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const s = read<T>(key);
    if (!s) { setPhase("choose"); setSaved(null); return; }
    setSaved(s);
    setPhase(s.deadline > Date.now() ? "choose" : "expired");
  }, [key]);

  const begin = useCallback(() => {
    const s: Saved<T> = { deadline: Date.now() + minutes * 60_000, startedAt: Date.now(), data: empty };
    try { localStorage.setItem(key, JSON.stringify(s)); } catch { /* storage blocked: the run will not survive a reload */ }
    setSaved(s); setDataState(empty); setDeadline(s.deadline); setNow(Date.now()); setPhase("running");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, minutes]);

  const resume = useCallback(() => {
    if (!saved) return;
    setDataState(saved.data); setDeadline(saved.deadline); setNow(Date.now());
    setPhase(saved.deadline > Date.now() ? "running" : "ended");
  }, [saved]);

  const setData = useCallback((f: (d: T) => T) => {
    setDataState((d) => {
      const n = f(d);
      try {
        const cur = read<T>(key);
        if (cur) localStorage.setItem(key, JSON.stringify({ ...cur, data: n }));
      } catch { /* see begin */ }
      return n;
    });
  }, [key]);

  const clear = useCallback(() => { try { localStorage.removeItem(key); } catch { /* nothing saved */ } }, [key]);

  useEffect(() => {
    if (phase !== "running") return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [phase]);
  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  useEffect(() => { if (phase === "running" && left <= 0) setPhase("ended"); }, [phase, left]);

  return { phase, saved, data, setData, left, begin, resume, clear, hasSaved: !!saved };
}

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

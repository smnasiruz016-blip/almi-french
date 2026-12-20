"use client";

// RR-483 · a mock's Expression écrite section: every task on one page under ONE official section clock (TCF Canada 60 min for 3
// tasks; TEF Canada 60 min = Section A 25 + Section B 35), each task with the live word counter and its official word rule.
// The countdown standard: the deadline and the drafts survive a reload; Resume / Start new; the section ends (locks) at zero; an
// ask-first screen when the time ran out while the learner was away. Each finished task can then go to the existing AI feedback.
import { useState } from "react";
import { WordCounter } from "./WordCounter";
import { Result, type SkillEstimate, type Feedback } from "./Result";
import { ModelAnswers, type ModelAnswer } from "./ModelAnswers";
import { useSectionClock, clock } from "./useSectionClock";
import type { OfficialWritingRule } from "@/lib/rr483/official";

export type WritingTaskView = { itemId: string; label: string; minutes: number | null; situation: string | null; instruction: string; rule: OfficialWritingRule | null };

export function MockWriting({ mockId, examId, minutes, tasks }: { mockId: string; examId: string; minutes: number; tasks: WritingTaskView[] }) {
  const c = useSectionClock<Record<string, string>>(`almifrench:ee:${mockId}`, minutes, {});
  const [busy, setBusy] = useState<string | null>(null);
  const [out, setOut] = useState<Record<string, { estimate: SkillEstimate; feedback: Feedback; models: ModelAnswer[] } | { error: string }>>({});
  const btn = "inline-flex min-h-[44px] items-center justify-center rounded-full px-6 py-3 text-sm font-semibold";

  async function feedback(t: WritingTaskView) {
    setBusy(t.itemId);
    try {
      const res = await fetch("/api/french/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ itemId: t.itemId, examId, response: { text: c.data[t.itemId] ?? "" } }) });
      const d = await res.json();
      setOut((o) => ({ ...o, [t.itemId]: res.ok ? { estimate: d.estimate, feedback: d.feedback ?? null, models: Array.isArray(d.models) ? d.models : [] } : { error: d.error ?? "Could not score this task." } }));
    } catch {
      setOut((o) => ({ ...o, [t.itemId]: { error: "Network error — please try again." } }));
    } finally {
      setBusy(null);
    }
  }

  if (c.phase === "boot") return <p className="text-sm text-almi-text-muted">Loading…</p>;
  if (c.phase === "choose" || c.phase === "expired") {
    const n = c.saved ? Object.values(c.saved.data).filter((x) => x.trim()).length : 0;
    return (
      <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-testid={c.phase === "expired" ? "expired-screen" : "resume-screen"}>
        {c.phase === "expired" ? (
          <>
            <h2 className="font-display text-lg font-semibold text-almi-ink">Time ran out while you were away</h2>
            <p className="mt-2 text-sm text-almi-text">The {minutes}-minute section ended with {n} of {tasks.length} task{tasks.length > 1 ? "s" : ""} started. Nothing was sent: you decide.</p>
          </>
        ) : c.hasSaved ? (
          <>
            <h2 className="font-display text-lg font-semibold text-almi-ink">You have a section in progress</h2>
            <p className="mt-2 text-sm text-almi-text">{n} of {tasks.length} task{tasks.length > 1 ? "s" : ""} started. The clock kept running while you were away.</p>
          </>
        ) : (
          <>
            <h2 className="font-display text-lg font-semibold text-almi-ink">Expression écrite · {minutes} minutes</h2>
            <p className="mt-2 text-sm text-almi-text">{tasks.length} tasks under one clock. Your drafts are saved in this browser as you type.</p>
          </>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          {c.hasSaved && <button type="button" className={`${btn} bg-almi-coral text-almi-ink`} onClick={c.resume} data-testid="resume">{c.phase === "expired" ? "Review my saved drafts" : "Resume"}</button>}
          <button type="button" className={`${btn} ${c.hasSaved ? "border border-almi-ink/15 text-almi-ink" : "bg-almi-coral text-almi-ink"}`} onClick={c.begin} data-testid="start-new">{c.hasSaved ? "Start new" : "Start the section"}</button>
        </div>
      </section>
    );
  }

  const locked = c.phase === "ended";
  return (
    <div className="space-y-6" data-testid="mock-writing">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded-2xl border border-almi-bg-peach bg-almi-paper/95 p-3 backdrop-blur">
        <span className="text-sm font-semibold text-almi-ink" data-testid="timer">{locked ? "Time is up: the section has ended." : `${clock(c.left)} left`}</span>
        {locked && <button type="button" className="text-xs font-semibold text-almi-coral-text underline" onClick={() => { c.clear(); c.begin(); }}>Start new</button>}
      </div>
      {tasks.map((t) => {
        const r = out[t.itemId];
        const text = c.data[t.itemId] ?? "";
        return (
          <section key={t.itemId} className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-task={t.label}>
            <h2 className="font-display text-base font-semibold text-almi-ink">{t.label}{t.minutes ? ` · about ${t.minutes} min` : ""}</h2>
            {t.situation && <p className="mt-2 whitespace-pre-line rounded-xl bg-almi-bg p-3 text-sm text-almi-text" lang="fr">{t.situation}</p>}
            <p className="mt-2 whitespace-pre-line text-sm font-medium text-almi-ink" lang="fr">{t.instruction}</p>
            <textarea value={text} readOnly={locked} onChange={(e) => c.setData((d) => ({ ...d, [t.itemId]: e.target.value }))} rows={9} lang="fr"
              placeholder="Votre réponse en français…" className="mt-3 w-full rounded-2xl border border-almi-bg-peach bg-almi-paper p-4 text-sm text-almi-text read-only:opacity-80" data-testid={`text-${t.label}`} />
            <WordCounter text={text} rule={t.rule} />
            {r && "error" in r && <p className="mt-2 text-sm text-almi-coral-text">{r.error}</p>}
            {r && "estimate" in r ? (
              <><Result estimate={r.estimate} feedback={r.feedback} /><ModelAnswers models={r.models} written /></>
            ) : (
              <button type="button" disabled={!text.trim() || busy !== null} onClick={() => void feedback(t)} className={`${btn} mt-3 bg-almi-coral text-almi-ink disabled:opacity-50`}>
                {busy === t.itemId ? "Scoring…" : "Get AI feedback on this task"}
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}

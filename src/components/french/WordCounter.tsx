"use client";

// RR-483 · the live word counter of every writing task. It counts with the product's one rule (a word must contain a letter or a
// digit: packWords) and, because the official pages do not say how an elided word ("l'homme") is counted, it shows BOTH counts.
// It shows the task's OFFICIAL min/max when the task is one of the exam's official tasks, and otherwise calls the item's target an
// AlmiFrench practice target. Below the minimum it warns that the task can be rated "A1 non atteint" (TCF) or loses marks (TEF).
import { packWords, packWordsElisionSplit } from "@/lib/rr423/pack-answer";
import { A1_NON_ATTEINT_WARNING, TEF_MIN_WARNING, type OfficialWritingRule } from "@/lib/rr483/official";

// RR-483b: a row marked targetKind "practice" (owner GREEN, 20 Dec 2026) whose minimum is also an official task's shows BOTH: the
// official rule, then its own range as an AlmiFrench practice target.
export function WordCounter({ text, rule, practice }: { text: string; rule: OfficialWritingRule | null; practice?: { min?: number | null; max?: number | null; marked?: boolean } }) {
  const n = packWords(text);
  const split = packWordsElisionSplit(text);
  const min = rule ? rule.min : practice?.min ?? null;
  const max = rule ? rule.max : practice?.max ?? null;
  const low = min !== null && Math.max(n, split) < min;
  const high = max !== null && Math.min(n, split) > max;
  const unsure = min !== null && !low && Math.min(n, split) < min; // one counting habit is under the minimum, the other is not
  const tef = rule?.exam.startsWith("TEF");
  return (
    <div className="mt-1 space-y-1 text-xs" data-testid="word-counter" aria-live="polite">
      <p className={low || high ? "font-semibold text-almi-coral-text" : "text-almi-text-muted"}>
        <span data-testid="word-count">{n}</span> words
        {split !== n && <> · <span data-testid="word-count-split">{split}</span> if each elision (l&apos;, d&apos;, qu&apos;…) counts as a word</>}
        {rule ? (
          <> · official {rule.exam} {rule.label}: {rule.max === null ? `${rule.minIsApprox ? "about " : "at least "}${rule.min} words (no maximum)` : `${rule.min}–${rule.max} words`}
            {practice?.marked && typeof practice.min === "number" && (
              <span data-testid="practice-target"> · AlmiFrench practice target {practice.min}{typeof practice.max === "number" ? `–${practice.max}` : "+"} words (not an official limit)</span>
            )}
          </>
        ) : min !== null ? (
          <> · AlmiFrench practice target {min}{max !== null ? `–${max}` : "+"} words (not an official limit)</>
        ) : null}
      </p>
      {rule && (low || unsure) && <p className="text-almi-coral-text" data-testid="word-warning">{tef ? TEF_MIN_WARNING : A1_NON_ATTEINT_WARNING}</p>}
      {rule && high && rule.max !== null && <p className="text-almi-coral-text" data-testid="word-warning-max">Above the official maximum of {rule.max} words. Outside the official range a task can be rated &quot;A1 non atteint&quot;: keep every task inside its range.</p>}
    </div>
  );
}

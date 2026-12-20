"use client";

// RR-423 · one WHOLE test (Compréhension de l'oral or écrite), every part in order, in its official shape, timed with the official
// module time. The server sends a SANITIZED copy: no key, no "why", and no CO script in exam mode. After submit the server returns
// the review: the learner's answer, the right answer and the why.
//
// RR-483 · TWO LISTENING MODES and the COUNTDOWN STANDARD.
//   exam mode     each recording plays as often as the official exam plays it (TCF: once); for TCF a document's questions appear
//                 only after its audio has played (the TCF rule: the question comes after the audio). For an exam whose play count is not
//                 confirmed by the official pages (TEF), the page says the once-only rule is AlmiFrench's choice, not the exam's.
//   practice mode replay as often as you like, and a transcript under each recording.
//   countdown     the DEADLINE (not the seconds left) is saved in this browser with the answers and the plays used, so a reload
//                 keeps the clock and the answers; on return the learner chooses Resume or Start new; the section ends (submits)
//                 at zero; when the time ran out while the learner was away, an ask-first screen offers to submit what was saved
//                 or to start again — nothing is submitted without the learner's say.

import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientItem, ClientTeil, ClientTest, RunMode } from "@/lib/rr423/test";

type Review = { teile: { n: number; head: string; rows: { id: string; stem: string; your: string; correct: string; ok: boolean; why: string }[] }[]; correct: number; total: number };
type Estimate = { points: number; max: number; percent: number; label: string; scale?: { scaleMin: number; scaleMax: number; score: number; nclc: number | null; label: string } };
type Saved = { deadline: number; answers: Record<string, string>; played: Record<string, number>; startedAt: number };

export const runKey = (itemId: string, mode: RunMode) => `almifrench:run:${itemId}:${mode}`;
function load(key: string): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(key) ?? "null") as Saved | null;
    return s && typeof s.deadline === "number" && s.answers && typeof s.answers === "object" ? { ...s, played: s.played ?? {} } : null;
  } catch {
    return null;
  }
}

function Player({ itemId, teil, text, plays, mode, confirmed, used, onUse }: { itemId: string; teil: number; text: number; plays: number; mode: RunMode; confirmed: boolean; used: number; onUse: () => void }) {
  const [state, setState] = useState<"idle" | "loading" | "playing" | "error">("idle");
  const urlRef = useRef<string | null>(null);
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);
  const limited = mode === "exam";
  const left = limited ? Math.max(0, plays - used) : Infinity;
  async function play() {
    if (left <= 0 || state === "playing" || state === "loading") return;
    setState("loading");
    try {
      if (!urlRef.current) {
        const res = await fetch(`/api/french/audio/${itemId}?teil=${teil}&text=${text}`);
        if (!res.ok) throw new Error("audio");
        urlRef.current = URL.createObjectURL(await res.blob());
      }
      const a = new Audio(urlRef.current);
      a.onended = () => setState("idle");
      a.onerror = () => setState("error");
      await a.play();
      onUse();
      setState("playing");
    } catch {
      setState("error");
    }
  }
  const rule = !limited
    ? "Practice mode: replay as often as you like."
    : confirmed
      ? `In the exam you hear this ${plays === 1 ? "once" : "twice"}.`
      : "AlmiFrench's exam mode plays it once. The official play count for this exam is not confirmed.";
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-almi-bg-peach bg-almi-bg px-3 py-2">
      <button type="button" onClick={play} disabled={left <= 0 || state === "playing" || state === "loading"} data-testid={`play-${teil}-${text}`}
        className="inline-flex min-h-[40px] items-center rounded-full bg-almi-coral px-4 text-sm font-semibold text-almi-ink disabled:opacity-50">
        {state === "loading" ? "Loading…" : state === "playing" ? "Playing…" : "▶ Écouter"}
      </button>
      <span className="text-xs text-almi-text-muted">
        {limited ? (left > 0 ? `${left} of ${plays} play${plays > 1 ? "s" : ""} left · ` : "No plays left · ") : ""}{rule}
      </span>
      {state === "error" && <span className="text-xs text-almi-coral-text">Audio unavailable.</span>}
    </div>
  );
}

function Field({ item, letters, value, onChange }: { item: ClientItem; letters: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="rounded-xl border border-almi-bg-peach bg-almi-paper px-3 py-3" data-item={item.id}>
      <p className="text-sm font-medium text-almi-ink" lang="fr">{item.stem}</p>
      {item.kind === "MC" ? (
        <div className="mt-2 flex flex-col gap-1.5">
          {(item.options ?? []).map((o) => (
            <label key={o.id} className="flex items-start gap-2 text-sm text-almi-text">
              <input type="radio" name={item.id} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} className="mt-1" />
              <span lang="fr"><span className="font-semibold">{o.id.toUpperCase()})</span> {o.text}</span>
            </label>
          ))}
        </div>
      ) : (
        <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={`Réponse : ${item.stem}`} className="mt-2 min-h-[40px] rounded-lg border border-almi-bg-peach bg-almi-paper px-3 text-sm">
          <option value="">Choisir une lettre</option>
          {letters.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      )}
    </div>
  );
}

type PartProps = { t: ClientTeil; itemId: string; co: boolean; mode: RunMode; confirmed: boolean; afterAudio: boolean; answers: Record<string, string>; set: (id: string, v: string) => void; played: Record<string, number>; use: (k: string) => void };
function Part({ t, itemId, co, mode, confirmed, afterAudio, answers, set, played, use }: PartProps) {
  const listFirst = t.ads.length > 0 || t.opinions.length > 0 || !!t.personen;
  const itemsFor = (i: number) => (listFirst ? [] : t.items.filter((it) => it.text === i));
  const loose = listFirst ? t.items : t.items.filter((it) => it.text < 0 || it.text >= t.texts.length);
  const fields = (list: ClientItem[]) => list.map((it) => <Field key={it.id} item={it} letters={t.letters} value={answers[it.id] ?? ""} onChange={(v) => set(it.id, v)} />);
  const [shown, setShown] = useState<Record<number, boolean>>({});
  return (
    <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-4 sm:p-5" data-teil={t.n}>
      <h2 className="font-display text-base font-semibold text-almi-ink" lang="fr">{t.head}</h2>
      {t.thema && <p className="mt-2 text-sm text-almi-text" lang="fr">{t.thema}</p>}
      {t.anweisung && <p className="mt-2 text-sm italic text-almi-text" lang="fr">{t.anweisung}</p>}
      {t.frage && <p className="mt-2 text-sm font-semibold text-almi-ink" lang="fr">{t.frage}</p>}
      <div className="mt-4 space-y-4">
        {t.texts.map((x, i) => {
          const k = `${t.n}-${i}`;
          // exam mode, CO: a document's questions come AFTER its audio (TCF rule)
          const gated = co && afterAudio && mode === "exam" && !listFirst && !(played[k] > 0);
          return (
            <div key={i} className="space-y-3">
              <div className="rounded-xl border border-almi-bg-peach bg-almi-bg px-3 py-3">
                <p className="text-sm font-semibold text-almi-ink" lang="fr">{x.title}</p>
                {co ? (
                  <div className="mt-2 space-y-2">
                    <Player itemId={itemId} teil={t.n} text={i} plays={t.plays || 1} mode={mode} confirmed={confirmed} used={played[k] ?? 0} onUse={() => use(k)} />
                    {mode === "practice" && x.transcript && (
                      <div>
                        <button type="button" className="text-xs font-semibold text-almi-coral-text underline" onClick={() => setShown((s) => ({ ...s, [i]: !s[i] }))} data-testid={`transcript-${t.n}-${i}`}>
                          {shown[i] ? "Hide transcript" : "Show transcript"}
                        </button>
                        {shown[i] && <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-almi-ink" lang="fr">{x.transcript}</p>}
                      </div>
                    )}
                  </div>
                ) : <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-almi-ink" lang="fr">{x.body}</p>}
              </div>
              {gated ? (itemsFor(i).length > 0 && <p className="text-xs text-almi-text-muted" data-testid={`gated-${k}`}>The question{itemsFor(i).length > 1 ? "s" : ""} for this document appear{itemsFor(i).length > 1 ? "" : "s"} after you play the audio.</p>) : fields(itemsFor(i))}
            </div>
          );
        })}
        {t.ads.length > 0 && <ul className="space-y-2">{t.ads.map((a) => <li key={a.id} className="rounded-xl border border-almi-bg-peach bg-almi-bg px-3 py-2 text-sm text-almi-ink" lang="fr"><span className="font-semibold">{a.id})</span> {a.text}</li>)}</ul>}
        {t.personen && <ul className="space-y-1 text-sm text-almi-ink" lang="fr">{t.personen.split("·").map((s, i) => <li key={i}>{s.trim()}</li>)}</ul>}
        {t.opinions.length > 0 && <ol className="space-y-2">{t.opinions.map((o) => <li key={o.n} className="rounded-xl border border-almi-bg-peach bg-almi-bg px-3 py-2 text-sm text-almi-ink" lang="fr"><span className="font-semibold">{o.who} :</span> {o.text}</li>)}</ol>}
        {fields(loose)}
      </div>
    </section>
  );
}

type Phase = "boot" | "choose" | "expired" | "running";

export function TestRunner({ itemId, payload, minutes, scoreLabel, mode = "exam", playsConfirmed = true, questionAfterAudio = false }: { itemId: string; payload: ClientTest; minutes: number; scoreLabel: string; mode?: RunMode; playsConfirmed?: boolean; questionAfterAudio?: boolean }) {
  const key = runKey(itemId, mode);
  const [phase, setPhase] = useState<Phase>("boot");
  const [saved, setSaved] = useState<Saved | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [played, setPlayed] = useState<Record<string, number>>({});
  const [deadline, setDeadline] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ review: Review; estimate: Estimate } | null>(null);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const total = payload.teile.reduce((n, t) => n + t.items.length, 0);
  const done = Object.values(answers).filter(Boolean).length;

  // on load: a saved run → Resume / Start new; a saved run whose time ran out → the ask-first screen; else a fresh start
  useEffect(() => {
    const s = load(key);
    if (!s) { begin(); return; }
    setSaved(s);
    setPhase(s.deadline > Date.now() ? "choose" : "expired");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const persist = useCallback((patch: Partial<Saved>) => {
    try {
      const cur = load(key);
      if (cur) localStorage.setItem(key, JSON.stringify({ ...cur, ...patch }));
    } catch { /* storage full or blocked: the run goes on, it just will not survive a reload */ }
  }, [key]);

  function begin() {
    const s: Saved = { deadline: Date.now() + minutes * 60_000, answers: {}, played: {}, startedAt: Date.now() };
    try { localStorage.setItem(key, JSON.stringify(s)); } catch { /* see persist */ }
    setAnswers({}); setPlayed({}); setDeadline(s.deadline); setStartedAt(s.startedAt); setNow(Date.now()); setPhase("running");
  }
  function resume(s: Saved) {
    setAnswers(s.answers); setPlayed(s.played ?? {}); setDeadline(s.deadline); setStartedAt(s.startedAt); setNow(Date.now()); setPhase("running");
  }

  const set = (id: string, v: string) => setAnswers((a) => { const n = { ...a, [id]: v }; persist({ answers: n }); return n; });
  const use = (k: string) => setPlayed((p) => { const n = { ...p, [k]: (p[k] ?? 0) + 1 }; persist({ played: n }); return n; });

  const submit = useCallback(async (ans: Record<string, string>, started: number) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/french/test/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, response: { answers: ans }, timeSpentSeconds: Math.max(0, Math.min(minutes * 60, Math.round((Date.now() - started) / 1000))) }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Something went wrong. Try again."); setBusy(false); return; }
      try { localStorage.removeItem(key); } catch { /* nothing saved */ }
      setResult({ review: data.review, estimate: data.estimate });
      window.scrollTo({ top: 0 });
    } catch {
      setError("Network error. Try again.");
      setBusy(false);
    }
  }, [itemId, key, minutes]);

  useEffect(() => {
    if (phase !== "running" || result) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [phase, result]);
  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  // the section ends at zero
  useEffect(() => { if (phase === "running" && left <= 0 && !result && !busy && !error) void submit(answersRef.current, startedAt); }, [phase, left, result, busy, error, submit, startedAt]);

  if (result) {
    const { review, estimate } = result;
    return (
      <div className="space-y-5" data-testid="test-review">
        <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">{scoreLabel}</p>
          <p className="mt-2 font-display text-3xl font-bold text-almi-ink" data-testid="test-score">{estimate.points} / {estimate.max} <span className="text-lg font-semibold text-almi-text-muted">({estimate.percent}%)</span></p>
          {estimate.scale ? (
            <p className="mt-2 text-sm text-almi-text" data-testid="test-scale">
              Estimated score on the official scale ({estimate.scale.scaleMin}–{estimate.scale.scaleMax}): <span className="font-semibold text-almi-ink">{estimate.scale.score}</span>
              {estimate.scale.nclc !== null ? <> · estimated NCLC <span className="font-semibold text-almi-ink">{estimate.scale.nclc}</span></> : <> · below NCLC 4</>}
              <span className="block text-xs text-almi-text-muted">{estimate.scale.label}. The real exam weights each item by its difficulty; this estimate is a straight conversion of your correct answers.</span>
            </p>
          ) : (
            <p className="mt-1 text-sm text-almi-text-muted">One point per item. This is not the official scoring scale of the exam, and not a CEFR, CLB or NCLC result.</p>
          )}
        </section>
        <h2 className="font-display text-lg font-semibold text-almi-ink">Answer review · {review.correct}/{review.total} correct</h2>
        {review.teile.map((t) => (
          <div key={t.n}>
            <h3 className="text-sm font-semibold text-almi-ink" lang="fr">{t.head} · {t.rows.filter((r) => r.ok).length}/{t.rows.length}</h3>
            <ul className="mt-2 space-y-2">
              {t.rows.map((r) => (
                <li key={r.id} className="rounded-xl border border-almi-bg-peach bg-almi-paper px-4 py-3">
                  <p className="text-sm font-medium text-almi-ink" lang="fr"><span aria-hidden className={r.ok ? "text-almi-teal" : "text-almi-coral-deep"}>{r.ok ? "✓ " : "✗ "}</span>{r.stem}</p>
                  <p className="mt-1 text-sm text-almi-text">Your answer: <span lang="fr" className={r.ok ? "text-almi-teal-text" : "text-almi-coral-text"}>{r.your}</span></p>
                  <p className="text-sm text-almi-text">Right answer: <span lang="fr" className="font-medium text-almi-ink">{r.correct}</span></p>
                  <p className="mt-1 text-sm text-almi-text-muted" lang="fr"><span className="font-semibold">Pourquoi :</span> {r.why}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  }

  const btn = "inline-flex min-h-[44px] items-center justify-center rounded-full px-6 py-3 text-sm font-semibold";
  if (phase === "boot") return <p className="text-sm text-almi-text-muted">Loading…</p>;
  if (phase === "choose" && saved) {
    const l = Math.max(0, Math.ceil((saved.deadline - Date.now()) / 1000));
    return (
      <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-testid="resume-screen">
        <h2 className="font-display text-lg font-semibold text-almi-ink">You have a run in progress</h2>
        <p className="mt-2 text-sm text-almi-text">{Object.values(saved.answers).filter(Boolean).length} of {total} answered · {Math.floor(l / 60)}:{String(l % 60).padStart(2, "0")} left on the clock (it kept running while you were away).</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className={`${btn} bg-almi-coral text-almi-ink`} onClick={() => resume(saved)} data-testid="resume">Resume</button>
          <button type="button" className={`${btn} border border-almi-ink/15 text-almi-ink`} onClick={begin} data-testid="start-new">Start new</button>
        </div>
      </section>
    );
  }
  if (phase === "expired" && saved) {
    const n = Object.values(saved.answers).filter(Boolean).length;
    return (
      <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-testid="expired-screen">
        <h2 className="font-display text-lg font-semibold text-almi-ink">Time ran out while you were away</h2>
        <p className="mt-2 text-sm text-almi-text">The {minutes}-minute section ended. You had answered {n} of {total}. Nothing has been submitted: you decide.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" disabled={busy} className={`${btn} bg-almi-coral text-almi-ink disabled:opacity-60`} onClick={() => { setAnswers(saved.answers); void submit(saved.answers, saved.startedAt); }} data-testid="submit-saved">
            {busy ? "Checking…" : `Submit my ${n} answer${n === 1 ? "" : "s"}`}
          </button>
          <button type="button" className={`${btn} border border-almi-ink/15 text-almi-ink`} onClick={begin} data-testid="start-new">Start new</button>
        </div>
        {error && <p className="mt-2 text-sm text-almi-coral-text">{error}</p>}
      </section>
    );
  }

  const mm = Math.floor(left / 60), ss = left % 60;
  return (
    <div className="space-y-5" data-testid="test-runner">
      <p className="text-sm text-almi-text">
        {payload.teile.length} part{payload.teile.length > 1 ? "s" : ""} · {total} items · {minutes} minutes (the official time). One point per item; your answers are
        checked when you submit or when the time is up. {mode === "exam" ? "Exam mode." : "Practice mode: replay and transcript."}
      </p>
      {payload.teile.map((t) => <Part key={t.n} t={t} itemId={itemId} co={payload.module === "co"} mode={mode} confirmed={playsConfirmed} afterAudio={questionAfterAudio} answers={answers} set={set} played={played} use={use} />)}
      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 rounded-2xl border border-almi-bg-peach bg-almi-paper/95 p-4 backdrop-blur">
        <button type="button" onClick={() => void submit(answersRef.current, startedAt)} disabled={busy} data-testid="submit-test" className={`${btn} bg-almi-coral text-almi-ink hover:bg-almi-coral-deep disabled:opacity-60`}>
          {busy ? "Checking…" : "Submit answers"}
        </button>
        <span className="text-sm text-almi-text-muted">{done} of {total} answered · <span data-testid="timer">{mm}:{String(ss).padStart(2, "0")}</span> left</span>
        {error && <span className="text-sm text-almi-coral-text">{error}</span>}
      </div>
    </div>
  );
}

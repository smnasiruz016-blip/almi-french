"use client";

// RR-483 · the timed speaking simulator. Per task: the examiner's prompt (pre-rendered Edge audio, no runtime TTS), then the
// OFFICIAL timers: preparation (when the official pages state one) and speaking time. During the speaking time the browser can
// record you; the recording stays in this browser (it is never uploaded). For AI feedback, type what you said: the existing AI
// feedback reads a transcript (it does not hear the recording).
import { useEffect, useRef, useState } from "react";
import { Result, type SkillEstimate, type Feedback } from "./Result";
import { ModelAnswers, type ModelAnswer } from "./ModelAnswers";
import { clock } from "./useSectionClock";
import { Dictation } from "./Dictation";
import { appendTranscript, dictationLang } from "@/lib/rr483b/dictation";

export type SpeakingTaskView = {
  key: string;
  itemId: string | null; // a mock row (AI feedback available) or null (timer only)
  label: string;
  task: string;
  promptText: string | null;
  examinerUrl: string | null;
  prepSeconds: number | null; // null = not stated by the official pages
  speakSeconds: number;
  prepBefore: boolean; // DELF/DALF: preparation before the oral; TCF T2: the 2 min are inside the 5 min 30
  slotLabel?: string | null; // RR-495: what the official time covers (DALF: the whole oral slot with the examiners)
};

type Phase = "idle" | "prep" | "speak" | "done";

function Task({ t, examId }: { t: SpeakingTaskView; examId: string | null }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [left, setLeft] = useState(0);
  const [rec, setRec] = useState<string | null>(null);
  const [recError, setRecError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<{ estimate: SkillEstimate; feedback: Feedback; models: ModelAnswer[] } | { error: string } | null>(null);
  const media = useRef<MediaRecorder | null>(null);
  const end = useRef(0);

  useEffect(() => {
    if (phase !== "prep" && phase !== "speak") return;
    const id = setInterval(() => {
      const l = Math.max(0, Math.ceil((end.current - Date.now()) / 1000));
      setLeft(l);
      if (l <= 0) {
        if (phase === "prep") void startSpeak();
        else stop();
      }
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function timer(seconds: number, p: Phase) { end.current = Date.now() + seconds * 1000; setLeft(seconds); setPhase(p); }
  function start() { setOut(null); setRec(null); if (t.prepSeconds && t.prepSeconds > 0) timer(t.prepSeconds, "prep"); else void startSpeak(); }
  async function startSpeak() {
    timer(t.speakSeconds, "speak");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => { stream.getTracks().forEach((x) => x.stop()); setRec(URL.createObjectURL(new Blob(chunks, { type: r.mimeType || "audio/webm" }))); };
      r.start();
      media.current = r;
    } catch {
      setRecError("No microphone access: the timer runs without a recording.");
    }
  }
  function stop() { if (media.current && media.current.state !== "inactive") media.current.stop(); media.current = null; setPhase("done"); }

  async function feedback() {
    if (!t.itemId || !examId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/french/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ itemId: t.itemId, examId, response: { transcript: text } }) });
      const d = await res.json();
      setOut(res.ok ? { estimate: d.estimate, feedback: d.feedback ?? null, models: Array.isArray(d.models) ? d.models : [] } : { error: d.error ?? "Could not score this task." });
    } catch {
      setOut({ error: "Network error — please try again." });
    } finally {
      setBusy(false);
    }
  }

  const btn = "inline-flex min-h-[44px] items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold";
  const prepLine = t.prepSeconds === null
    ? "Preparation: not stated by the official pages, so the simulator gives none."
    : t.prepSeconds === 0 ? "No preparation." : `Preparation ${clock(t.prepSeconds)}${t.prepBefore ? " before the oral" : " (inside the task time)"}.`;
  return (
    <section className="rounded-2xl border border-almi-bg-peach bg-almi-paper p-5" data-task={t.key}>
      <h2 className="font-display text-base font-semibold text-almi-ink">{t.label}</h2>
      <p className="mt-1 text-sm text-almi-text">{t.task}</p>
      <p className="mt-1 text-xs text-almi-text-muted" data-testid={`timers-${t.key}`}>{prepLine} {t.slotLabel ? `${clock(t.speakSeconds)}: ${t.slotLabel}.` : `Speaking ${clock(t.speakSeconds)}.`}</p>
      {t.promptText && <p className="mt-3 whitespace-pre-line rounded-xl bg-almi-bg p-3 text-sm text-almi-ink" lang="fr">{t.promptText}</p>}
      {t.examinerUrl && (
        <div className="mt-3">
          <p className="text-xs text-almi-text-muted">The examiner&apos;s prompt (recorded voice):</p>
          <audio controls preload="none" src={t.examinerUrl} className="mt-1 w-full" />
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {phase === "idle" || phase === "done" ? (
          <button type="button" className={`${btn} bg-almi-coral text-almi-ink`} onClick={start} data-testid={`start-${t.key}`}>{phase === "done" ? "Again" : "Start the timer"}</button>
        ) : (
          <>
            <span className="font-display text-2xl font-bold text-almi-ink" data-testid={`clock-${t.key}`}>{clock(left)}</span>
            <span className="text-sm font-semibold text-almi-text">{phase === "prep" ? "Preparation" : "Speak now"}</span>
            <button type="button" className={`${btn} border border-almi-ink/15 text-almi-ink`} onClick={() => (phase === "prep" ? void startSpeak() : stop())}>{phase === "prep" ? "Start speaking now" : "Stop"}</button>
          </>
        )}
      </div>
      {recError && <p className="mt-2 text-xs text-almi-coral-text">{recError}</p>}
      {phase === "done" && rec && (
        <div className="mt-3">
          <p className="text-xs text-almi-text-muted">Your recording (kept in this browser only, never uploaded):</p>
          <audio controls src={rec} className="mt-1 w-full" />
        </div>
      )}
      {(phase === "speak" || phase === "done") && t.itemId && (
        <div className="mt-4">
          <p className="text-xs text-almi-text-muted">For AI feedback, type what you said, or press Dictate where your browser offers it. The AI reads your transcript; it does not hear the recording.</p>
          {/* RR-483b: optional browser speech-to-text into the same box; it stops when the speaking time ends */}
          <Dictation lang={dictationLang(examId)} onAppend={(x) => setText((cur) => appendTranscript(cur, x))} stopSignal={phase === "done"} />
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} lang="fr" placeholder="Transcription de votre réponse…" className="mt-2 w-full rounded-2xl border border-almi-bg-peach bg-almi-paper p-3 text-sm" />
          {out && "error" in out && <p className="mt-2 text-sm text-almi-coral-text">{out.error}</p>}
          {out && "estimate" in out ? (
            <><Result estimate={out.estimate} feedback={out.feedback} /><ModelAnswers models={out.models} written={false} /></>
          ) : phase !== "done" ? null : (
            <button type="button" disabled={!text.trim() || busy} onClick={() => void feedback()} className={`${btn} mt-2 bg-almi-coral text-almi-ink disabled:opacity-50`}>{busy ? "Scoring…" : "Get AI feedback"}</button>
          )}
        </div>
      )}
    </section>
  );
}

export function SpeakingSimulator({ tasks, examId }: { tasks: SpeakingTaskView[]; examId: string | null }) {
  return <div className="space-y-5" data-testid="speaking-simulator">{tasks.map((t) => <Task key={t.key} t={t} examId={examId} />)}</div>;
}

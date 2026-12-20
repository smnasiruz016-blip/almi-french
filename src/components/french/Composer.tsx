"use client";

// One-item practice composer for all four skills:
//   Reading   — passages + questions, auto-marked
//   Listening — server TTS audio (script never sent) + questions, auto-marked
//   Writing   — production écrite, AI feedback (Pro)
//   Speaking  — spoken-answer transcript, AI feedback (Pro)
// Posts to /api/french/submit and renders the engine estimate.

import { useState } from "react";
import type { FrenchItem } from "@prisma/client";
import { Result, type SkillEstimate, type Feedback } from "./Result";
import { ModelAnswers, type ModelAnswer } from "./ModelAnswers";
import { packWords } from "@/lib/rr423/pack-answer";
import { WordCounter } from "./WordCounter";
import { formatFor, officialSlotLabel, officialWritingRule } from "@/lib/rr483/official";
import { officialSpeakUnstatedPrep } from "@/lib/rr483c/official-targets";
import { Dictation } from "./Dictation";
import { appendTranscript, dictationLang } from "@/lib/rr483b/dictation";
import { clock } from "./useSectionClock";

type Opt = { id: string; text: string };
type Q = { id: string; kind?: string; stem: string; options?: Opt[] };
type Payload = {
  passages?: { id: string; heading?: string; body: string }[];
  questions?: Q[];
  situation?: string;
  instruction?: string;
  wordMin?: number;
  wordMax?: number | null;
  task?: string;
  taskPrompt?: string;
  prepSeconds?: number;
  speakSeconds?: number;
  targetKind?: "practice"; // RR-483b: the word range is an AlmiFrench practice target, not an official limit
  timingKind?: "practice"; // RR-483b: the prep/speaking timing is an AlmiFrench practice target, not an official timing
};

export type ComposerItem = Pick<FrenchItem, "id" | "skill" | "title" | "prompt"> & { payload: Payload };

export function Composer({ item, examId }: { item: ComposerItem; examId: string }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ estimate: SkillEstimate; feedback: Feedback; models: ModelAnswer[] } | null>(null);

  const p = item.payload;
  const isReading = item.skill === "COMPREHENSION_ECRITE";
  const isListening = item.skill === "COMPREHENSION_ORALE";
  const isWriting = item.skill === "EXPRESSION_ECRITE";
  const isSpeaking = item.skill === "EXPRESSION_ORALE";
  const words = packWords(text); // RR-456: the pack's rule, a word must contain a letter or a digit

  async function submit() {
    setBusy(true);
    setError(null);
    const response =
      isReading || isListening ? { answers } : isWriting ? { text } : { transcript: text };
    try {
      const res = await fetch("/api/french/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: item.id, examId, response }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not score this attempt.");
      } else {
        // RR-450: the model answers come only with the result, never with the item.
        setResult({ estimate: data.estimate, feedback: data.feedback ?? null, models: Array.isArray(data.models) ? data.models : [] });
      }
    } catch {
      setError("Network error — please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (result)
    return (
      <>
        <Result estimate={result.estimate} feedback={result.feedback} />
        <ModelAnswers models={result.models} written={isWriting} />
      </>
    );

  return (
    <div className="mt-4">
      <h1 className="font-display text-2xl font-bold text-almi-ink">{item.title}</h1>
      <p className="mt-2 whitespace-pre-line text-almi-text">{item.prompt}</p>

      {/* RR-401: the task itself. Writing items carry a situation + instruction and speaking items a taskPrompt in their
          payload; the composer never showed them, so a learner saw only the generic line above. */}
      {isWriting && (p.situation || p.instruction) && (
        <div className="mt-4 rounded-2xl border border-almi-bg-peach bg-almi-paper p-5 text-sm text-almi-text">
          {p.situation && <p className="whitespace-pre-line">{p.situation}</p>}
          {p.instruction && <p className={`whitespace-pre-line font-medium text-almi-ink ${p.situation ? "mt-3" : ""}`}>{p.instruction}</p>}
        </div>
      )}
      {isSpeaking && p.taskPrompt && (
        <div className="mt-4 rounded-2xl border border-almi-bg-peach bg-almi-paper p-5 text-sm font-medium text-almi-ink">
          <p className="whitespace-pre-line">{p.taskPrompt}</p>
        </div>
      )}
      {isSpeaking && p.timingKind === "practice" && typeof p.speakSeconds === "number" && (
        <p className="mt-2 text-xs text-almi-text-muted" data-testid="practice-timing">
          AlmiFrench practice target: {p.prepSeconds ? `${clock(p.prepSeconds)} preparation` : "no preparation"}
          {/* RR-483c: when the speaking time IS official for this exam (TEF), only the preparation is a practice target */}
          {officialSpeakUnstatedPrep(examId, p.speakSeconds, formatFor)
            ? <span data-testid="official-speak"> (the official pages do not state one) · official speaking time {clock(p.speakSeconds)}</span>
            : <>, {clock(p.speakSeconds)} speaking (not an official timing)</>}
        </p>
      )}
      {/* RR-495: a row on the official DALF slot says what its 30 minutes are (the same words as the speaking timer and the format table) */}
      {isSpeaking && p.timingKind !== "practice" && officialSlotLabel(examId, p.prepSeconds, p.speakSeconds) && (
        <p className="mt-2 text-xs text-almi-text-muted" data-testid="official-slot">
          Official timing: {p.prepSeconds ? `${clock(p.prepSeconds)} preparation, then ` : ""}{clock(p.speakSeconds!)}: {officialSlotLabel(examId, p.prepSeconds, p.speakSeconds)}
        </p>
      )}

      {isListening && (
        <audio controls preload="none" className="mt-4 w-full" src={`/api/french/audio/${item.id}`}>
          Your browser does not support audio playback.
        </audio>
      )}

      {isReading &&
        p.passages?.map((psg) => (
          <article key={psg.id} className="mt-4 rounded-2xl border border-almi-bg-peach bg-almi-paper p-5">
            {psg.heading && <h3 className="font-semibold text-almi-ink">{psg.heading}</h3>}
            <p className="mt-2 whitespace-pre-line text-sm text-almi-text">{psg.body}</p>
          </article>
        ))}

      {(isReading || isListening) && (
        <div className="mt-5 space-y-4">
          {p.questions?.map((q, i) => (
            <fieldset key={q.id} className="rounded-2xl border border-almi-bg-peach p-4">
              <legend className="px-1 text-sm font-medium text-almi-ink">
                {i + 1}. {q.stem}
              </legend>
              <div className="mt-2 space-y-1.5">
                {(q.options ?? [
                  { id: "true", text: "Vrai" },
                  { id: "false", text: "Faux" },
                ]).map((o) => (
                  <label key={o.id} className="flex items-center gap-2 text-sm text-almi-text">
                    <input
                      type="radio"
                      name={q.id}
                      value={o.id}
                      checked={answers[q.id] === o.id}
                      onChange={() => setAnswers((a) => ({ ...a, [q.id]: o.id }))}
                    />
                    {o.text}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      )}

      {(isWriting || isSpeaking) && (
        <div className="mt-5">
          {isSpeaking && (
            <p className="mb-2 text-xs text-almi-text-muted">
              Speak your answer aloud, then type what you said (transcript), or press Dictate where your browser offers
              it. Graded on language only — never your accent.
            </p>
          )}
          {isSpeaking && <Dictation lang={dictationLang(examId)} onAppend={(t) => setText((cur) => appendTranscript(cur, t))} />}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={isSpeaking ? 6 : 10}
            placeholder={isWriting ? "Votre réponse en français…" : "Transcription de votre réponse…"}
            className="w-full rounded-2xl border border-almi-bg-peach bg-almi-paper p-4 text-sm text-almi-text"
          />
          {/* RR-483: the live counter with the OFFICIAL rule of this task (or a plainly labelled practice target) */}
          {isWriting && <WordCounter text={text} rule={officialWritingRule(examId, p)} practice={{ min: p.wordMin ?? null, max: p.wordMax ?? null, marked: p.targetKind === "practice" }} />}
        </div>
      )}

      {error && <p className="mt-4 text-sm font-medium text-almi-coral-text">{error}</p>}

      <button
        type="button"
        onClick={submit}
        disabled={busy || ((isWriting || isSpeaking) && words === 0)}
        className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-full bg-almi-coral px-6 py-2.5 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep disabled:opacity-60"
      >
        {busy ? "Scoring…" : "Submit for an estimate"}
      </button>
    </div>
  );
}

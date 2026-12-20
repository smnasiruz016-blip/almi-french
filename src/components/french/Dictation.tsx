"use client";

// RR-483b · the optional "Dictate" control beside a speaking answer box. It appears only when this browser has the Web Speech API
// (SpeechRecognition / webkitSpeechRecognition); otherwise it renders nothing and the page is typing-only, exactly as before.
// The recognised words are appended to the SAME editable box, so the learner can correct them before submitting. The browser's
// own speech service does the recognition: AlmiFrench sends no audio anywhere and makes no extra AI call.
import { useEffect, useRef, useState } from "react";
import { createDictation, getRecognitionCtor, isFatalDictationError, type DictationState } from "@/lib/rr483b/dictation";

export const DICTATION_NOTE =
  "Dictation uses your browser's own speech service, not AlmiFrench. Check and correct the text before you submit.";

export function Dictation({ lang, onAppend, stopSignal }: { lang: "fr-FR" | "fr-CA"; onAppend: (text: string) => void; stopSignal?: boolean }) {
  const [supported, setSupported] = useState(false); // false on the server and before mount: typing only
  const [state, setState] = useState<DictationState>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const ctl = useRef<ReturnType<typeof createDictation> | null>(null);
  const append = useRef(onAppend);
  useEffect(() => {
    append.current = onAppend;
  }, [onAppend]);

  useEffect(() => {
    const Ctor = getRecognitionCtor(typeof window === "undefined" ? null : window);
    if (!Ctor) return;
    ctl.current = createDictation(Ctor, lang, {
      onText: (t) => append.current(t),
      onState: setState,
      onError: (code, msg) => {
        setMessage(msg);
        if (isFatalDictationError(code)) setSupported(false); // denied or impossible: typing only from now on
      },
    });
    setSupported(true);
    return () => ctl.current?.stop();
  }, [lang]);

  useEffect(() => {
    if (stopSignal) ctl.current?.stop();
  }, [stopSignal]);

  if (!supported) return message ? <p className="mt-2 text-xs text-almi-coral-text" role="status" data-testid="dictation-message">{message}</p> : null;
  const listening = state === "listening";
  return (
    <div className="mt-2" data-testid="dictation">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-pressed={listening}
          data-testid="dictation-toggle"
          onClick={() => {
            setMessage(null);
            if (listening) ctl.current?.stop();
            else ctl.current?.start();
          }}
          className={`inline-flex min-h-[44px] items-center justify-center rounded-full border px-5 py-2 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-almi-coral ${listening ? "border-almi-coral bg-almi-coral text-almi-ink" : "border-almi-ink/15 text-almi-ink"}`}
        >
          {listening ? "Stop dictation" : "Dictate (speak French)"}
        </button>
        <span role="status" aria-live="polite" className="text-sm font-semibold text-almi-ink" data-testid="dictation-state">
          {listening ? "Listening… speak now" : ""}
        </span>
      </div>
      <p className="mt-1 text-xs text-almi-text-muted">{DICTATION_NOTE}</p>
      {message && <p className="mt-1 text-xs text-almi-coral-text" data-testid="dictation-message">{message}</p>}
    </div>
  );
}

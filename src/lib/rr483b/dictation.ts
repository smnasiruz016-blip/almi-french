// RR-483b · speaking: optional browser speech-to-text (owner GREEN, 20 Dec 2026).
// Uses ONLY the browser's own Web Speech API (SpeechRecognition / webkitSpeechRecognition). No server transcription, no paid API,
// no new AI call, and AlmiFrench uploads no audio. Where the API is missing, denied or fails, typing stays exactly as before.
// Pure logic (no React, no DOM) so it can be checked in node: feature detection, the recognised text appended to the answer,
// stop, and plain error messages.

export type RecognitionResultLike = { isFinal: boolean; 0: { transcript: string }; length?: number };
export type RecognitionEventLike = { resultIndex: number; results: ArrayLike<RecognitionResultLike> };
export type RecognitionErrorLike = { error: string };
export interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEventLike) => void) | null;
  onerror: ((e: RecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
export type RecognitionCtor = new () => RecognitionLike;

/** The browser's recognition constructor, or null when this browser has none (then the page offers typing only). */
export function getRecognitionCtor(w: unknown): RecognitionCtor | null {
  if (!w || typeof w !== "object") return null;
  const o = w as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  const c = o.SpeechRecognition ?? o.webkitSpeechRecognition;
  return typeof c === "function" ? (c as RecognitionCtor) : null;
}

/** fr-CA for the Canadian exams (TCF Canada, TEF Canada, TEFAQ, TCF Québec), fr-FR for every other version. */
export function dictationLang(examId: string | null | undefined): "fr-FR" | "fr-CA" {
  return /canada|tefaq|quebec/i.test(examId ?? "") ? "fr-CA" : "fr-FR";
}

/** The recognised words are ADDED to what the learner already has (typed or dictated); nothing is replaced. */
export function appendTranscript(current: string, addition: string): string {
  const add = addition.replace(/\s+/g, " ").trim();
  if (!add) return current;
  if (!current.trim()) return add;
  return /\s$/.test(current) ? current + add : `${current} ${add}`;
}

/** The final (not interim) text of one result event, from its resultIndex on. */
export function finalTextOf(e: RecognitionEventLike): string {
  const out: string[] = [];
  for (let i = e.resultIndex; i < e.results.length; i++) {
    const r = e.results[i];
    if (r && r.isFinal && r[0]?.transcript) out.push(r[0].transcript);
  }
  return out.join(" ");
}

/** Plain messages; each one ends by sending the learner back to typing. "aborted" (our own stop) shows nothing. */
export function dictationErrorMessage(code: string): string | null {
  switch (code) {
    case "aborted":
      return null;
    case "no-speech":
      return "No speech was heard. Try again, or type your answer.";
    case "not-allowed":
    case "service-not-allowed":
      return "The microphone or the browser's speech service is not allowed here. Type your answer instead.";
    case "network":
      return "The browser's speech service could not be reached (network). Type your answer instead.";
    case "audio-capture":
      return "No microphone was found. Type your answer instead.";
    case "language-not-supported":
      return "This browser cannot recognise French speech. Type your answer instead.";
    default:
      return "Speech recognition stopped. Type your answer instead.";
  }
}

/** After these errors the dictation button is withdrawn: only typing is offered. */
export const isFatalDictationError = (code: string) => code === "not-allowed" || code === "service-not-allowed" || code === "language-not-supported" || code === "audio-capture";

export type DictationState = "idle" | "listening";
export type DictationHandlers = { onText: (finalText: string) => void; onState: (s: DictationState) => void; onError: (code: string, message: string | null) => void };

/** One dictation session controller around the browser's recognition object. */
export function createDictation(Ctor: RecognitionCtor, lang: string, h: DictationHandlers) {
  let rec: RecognitionLike | null = null;
  let listening = false;
  const setIdle = () => {
    if (listening) { listening = false; h.onState("idle"); }
    rec = null;
  };
  return {
    get listening() { return listening; },
    start() {
      if (listening) return;
      if (rec) { try { rec.stop(); } catch { /* ignore */ } rec = null; } // a stopped session still closing: drop it
      try {
        const r = new Ctor();
        r.lang = lang;
        r.continuous = true;
        r.interimResults = false;
        r.onresult = (e) => { if (rec !== r) return; const t = finalTextOf(e); if (t.trim()) h.onText(t); };
        r.onerror = (e) => { if (rec !== r) return; h.onError(e.error, dictationErrorMessage(e.error)); setIdle(); };
        r.onend = () => { if (rec === r) setIdle(); };
        rec = r;
        r.start();
        listening = true;
        h.onState("listening");
      } catch {
        rec = null;
        h.onError("start-failed", dictationErrorMessage("start-failed"));
      }
    },
    /** Ends listening at once (the button goes back to "Dictate"). The browser may still deliver the final words it already
     *  heard: they are added until the session ends. */
    stop() {
      const r = rec;
      if (!r) return;
      if (listening) { listening = false; h.onState("idle"); }
      try { r.stop(); } catch { rec = null; }
    },
  };
}

// RR-483b gate (build): practice-target labels + browser dictation. File-only: it never reads the database.
//   P1 no seed row is labelled "practice" while its own target is official (a false label)
//   P2 every seed row of the owner's GREEN groups whose target is not official carries the label
//   P3 a labelled row never prints its range as a bare "(N–M mots)"
//   P4 the UI shows the labels: WordCounter's practice line for marked rows, Composer's practice timing line
//   D1 feature detection: no SpeechRecognition / webkitSpeechRecognition → no dictation (typing only)
//   D2 typing stays: the answer box never depends on dictation support; Dictation renders nothing until supported
//   D3 recognised final text is APPENDED to the box (interim results ignored)
//   D4 stop ends listening (the recognition is stopped, the state is idle)
//   D5 errors give a plain message and fall back to typing (denied → the button is withdrawn)
//   D6 no server transcription, no upload, no AI call from dictation; the submit body is unchanged
//   D7 language: fr-CA for the Canadian exams, fr-FR otherwise
import { readFileSync } from "node:fs";
import { ITEMS as A1 } from "../seed/a1";
import { ITEMS as A2 } from "../seed/a2";
import { ITEMS as B1 } from "../seed/b1";
import { ITEMS as B2 } from "../seed/b2";
import { ITEMS as C1 } from "../seed/c1";
import { ITEMS as C2 } from "../seed/c2";
import { inRound1Green, practiceLabelled, writingTargetIsOfficial, speakingTimingIsOfficial } from "../../src/lib/rr483b/practice-target";
import { appendTranscript, createDictation, dictationErrorMessage, dictationLang, getRecognitionCtor, isFatalDictationError, type RecognitionLike } from "../../src/lib/rr483b/dictation";

const fails: string[] = [];
const ok: string[] = [];
const check = (id: string, cond: boolean, why: string) => { if (!cond) fails.push(`${id} ${why}`); };
const src = (f: string) => readFileSync(f, "utf8");

// ── P1–P3: seed sources ──
let labelled = 0;
for (const i of [...A1, ...A2, ...B1, ...B2, ...C1, ...C2]) {
  const p = JSON.parse(JSON.stringify(i.payload ?? {})) as Record<string, unknown>;
  const fam = (i.examFamily as string | null) ?? null, lvl = String(i.level), sk = String(i.skill);
  const marked = p.targetKind === "practice" || p.timingKind === "practice";
  if (marked) labelled++;
  if (sk === "EXPRESSION_ECRITE" && p.targetKind === "practice") check("P1", !writingTargetIsOfficial(fam, lvl, p.wordMin as number, p.wordMax as number | null), `"${i.title}" is labelled a practice target but ${p.wordMin}–${p.wordMax} is official`);
  if (sk === "EXPRESSION_ORALE" && p.timingKind === "practice") check("P1", !speakingTimingIsOfficial(fam, lvl, p.prepSeconds as number, p.speakSeconds as number), `"${i.title}" is labelled a practice timing but ${p.prepSeconds}/${p.speakSeconds} is official`);
  if (p.targetKind && sk !== "EXPRESSION_ECRITE") fails.push(`P1 "${i.title}" carries targetKind on a ${sk} row`);
  if (p.timingKind && sk !== "EXPRESSION_ORALE") fails.push(`P1 "${i.title}" carries timingKind on a ${sk} row`);
  const r = { examFamily: fam, level: lvl, skill: sk, prompt: String(i.prompt), payload: p };
  if (inRound1Green(r)) check("P2", practiceLabelled(r) === null, `"${i.title}" (${lvl} ${fam} ${sk}) is in the GREEN groups with a non-official target but is not labelled`);
  if (marked) check("P3", !/\(\d+\s*[–-]\s*\d+ mots\)/.test(String(i.prompt)), `"${i.title}" prints its range as "(N–M mots)" without the practice-target label`);
}
ok.push(`P1–P3 ${labelled} seed rows labelled, none falsely`);

// ── P4: the UI reads the labels ──
const composer = src("src/components/french/Composer.tsx");
const counter = src("src/components/french/WordCounter.tsx");
check("P4", /marked:\s*p\.targetKind === "practice"/.test(composer), "Composer does not pass the targetKind mark to the WordCounter");
check("P4", /practice\?\.marked[\s\S]{0,200}AlmiFrench practice target/.test(counter), "WordCounter does not show the practice target of a marked row beside the official rule");
check("P4", /p\.timingKind === "practice"[\s\S]{0,300}AlmiFrench practice target[\s\S]{0,200}not an official timing/.test(composer), "Composer does not label a practice speaking timing");

// ── D1: feature detection ──
class FakeRec implements RecognitionLike {
  static last: FakeRec | null = null;
  lang = ""; continuous = false; interimResults = true; started = 0; stopped = 0;
  onresult: RecognitionLike["onresult"] = null; onerror: RecognitionLike["onerror"] = null; onend: RecognitionLike["onend"] = null;
  constructor() { FakeRec.last = this; }
  start() { this.started++; }
  stop() { this.stopped++; }
}
check("D1", getRecognitionCtor({}) === null, "an object without the API was detected as supported");
check("D1", getRecognitionCtor(null) === null && getRecognitionCtor(undefined) === null, "no window was detected as supported");
check("D1", getRecognitionCtor({ webkitSpeechRecognition: "not a constructor" }) === null, "a non-function was accepted as the API");
check("D1", getRecognitionCtor({ webkitSpeechRecognition: FakeRec }) === FakeRec, "webkitSpeechRecognition was not detected");
check("D1", getRecognitionCtor({ SpeechRecognition: FakeRec }) === FakeRec, "SpeechRecognition was not detected");

// ── D2: typing stays ──
const dict = src("src/components/french/Dictation.tsx");
const sim = src("src/components/french/SpeakingSimulator.tsx");
check("D2", /useState\(false\)/.test(dict) && /if \(!supported\) return message \?/.test(dict), "Dictation does not start unsupported (typing only) and render nothing when unsupported");
check("D2", /getRecognitionCtor\(/.test(dict) && /if \(!Ctor\) return;/.test(dict), "Dictation does not feature-detect before offering the button");
check("D2", /\{\(isWriting \|\| isSpeaking\) && \(\s*<div className="mt-5">[\s\S]*?<textarea/.test(composer), "Composer's answer box is no longer shown for every speaking task");
check("D2", !/supported[\s\S]{0,40}<textarea/.test(composer) && !/supported[\s\S]{0,40}<textarea/.test(sim), "an answer box depends on dictation support");
check("D2", /<Dictation[^>]*onAppend=\{\(t\) => setText\(\(cur\) => appendTranscript\(cur, t\)\)\}/.test(composer), "Composer does not append dictation into its own answer box");
check("D2", /<Dictation[^>]*onAppend=\{\(x\) => setText\(\(cur\) => appendTranscript\(cur, x\)\)\}/.test(sim), "the speaking simulator does not append dictation into its answer box");

// ── D3: append ──
const texts: string[] = []; const states: string[] = []; const errs: [string, string | null][] = [];
const ctl = createDictation(FakeRec, "fr-CA", { onText: (t) => texts.push(t), onState: (s) => states.push(s), onError: (c, m) => errs.push([c, m]) });
ctl.start();
const rec = FakeRec.last!;
check("D3", rec.started === 1 && rec.lang === "fr-CA" && rec.continuous === true && rec.interimResults === false, "start does not open one recognition in the task's language");
check("D3", ctl.listening && states.at(-1) === "listening", "start does not show the listening state");
rec.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "je voudrais" } }, { isFinal: false, 0: { transcript: "inter" } }] });
rec.onresult?.({ resultIndex: 1, results: [{ isFinal: true, 0: { transcript: "je voudrais" } }, { isFinal: true, 0: { transcript: "un renseignement" } }] });
check("D3", texts.join("|") === "je voudrais|un renseignement", `final results were not delivered once each (got ${JSON.stringify(texts)})`);
let box = "Bonjour,";
for (const t of texts) box = appendTranscript(box, t);
check("D3", box === "Bonjour, je voudrais un renseignement", `recognised text did not append to the box (got "${box}")`);
check("D3", appendTranscript("", "  salut  ") === "salut" && appendTranscript("abc ", "def") === "abc def" && appendTranscript("abc", "") === "abc", "appendTranscript replaces or mangles the learner's text");

// ── D4: stop ──
ctl.stop();
check("D4", rec.stopped === 1, "stop did not stop the browser's recognition");
check("D4", !ctl.listening && states.at(-1) === "idle", "stop did not end the listening state");
rec.onend?.();
ctl.start();
check("D4", FakeRec.last !== rec && FakeRec.last!.started === 1 && ctl.listening, "a second start after stop does not open a new session");
const rec2 = FakeRec.last!;
rec2.onend?.();
check("D4", !ctl.listening && states.at(-1) === "idle", "the browser ending the session did not end the listening state");

// ── D5: errors ──
ctl.start();
const rec3 = FakeRec.last!;
rec3.onerror?.({ error: "not-allowed" });
check("D5", !ctl.listening && errs.at(-1)?.[0] === "not-allowed" && /Type your answer/.test(errs.at(-1)?.[1] ?? ""), "a denied microphone does not stop listening with a plain message");
check("D5", isFatalDictationError("not-allowed") && isFatalDictationError("service-not-allowed") && !isFatalDictationError("no-speech") && !isFatalDictationError("network"), "denied must withdraw the button; no-speech / network must not");
for (const c of ["no-speech", "network", "audio-capture", "language-not-supported", "something-new"]) check("D5", /type your answer/i.test(dictationErrorMessage(c) ?? ""), `error "${c}" has no plain fall-back message`);
check("D5", dictationErrorMessage("aborted") === null, "our own stop (aborted) shows an error");
check("D5", /setSupported\(false\)/.test(dict) && /isFatalDictationError\(code\)/.test(dict), "Dictation does not fall back to typing only after a denied error");

// ── D6: nothing leaves the browser through AlmiFrench ──
const lib = src("src/lib/rr483b/dictation.ts");
for (const [f, s] of [["dictation.ts", lib], ["Dictation.tsx", dict]] as const) {
  check("D6", !/fetch\(|XMLHttpRequest|sendBeacon|FormData|MediaRecorder|anthropic|openai|\/api\//i.test(s.replace(/\/\/.*$/gm, "")), `${f} sends something (fetch / upload / recorder / AI)`);
}
check("D6", /\{ transcript: text \}/.test(composer) && /response: \{ transcript: text \}/.test(sim), "the speaking submit body changed (it must stay the typed/dictated transcript only)");
check("D6", /browser's own speech service/.test(dict), "the note that the browser's own speech service does the recognition is missing");
check("D6", /aria-pressed=\{listening\}/.test(dict) && /type="button"/.test(dict) && /aria-live="polite"/.test(dict), "the start/stop control is not a keyboard button with an announced listening state");

// ── D7: language ──
check("D7", dictationLang("tcf-canada") === "fr-CA" && dictationLang("tef-canada") === "fr-CA" && dictationLang("tefaq") === "fr-CA" && dictationLang("delf-b2") === "fr-FR" && dictationLang("tcf-tp") === "fr-FR" && dictationLang(null) === "fr-FR", "wrong recognition language for an exam");
ok.push("D1–D7 dictation: detect, typing fallback, append, stop, errors, no upload, language");

if (fails.length) {
  console.error(`✗ RR-483b gate RED (${fails.length}):`);
  for (const f of fails) console.error(`  ${f}`);
  process.exit(1);
}
console.log(`✓ RR-483b gate GREEN: ${ok.join(" · ")}`);

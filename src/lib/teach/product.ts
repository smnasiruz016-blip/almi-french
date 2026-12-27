// THE FRENCH TEACHER · everything the shared engine (src/teach/engine) needs to know about this product, in one file.
// The engine folder is a copy: it is changed only in its home repository (scripts/gates/engine-fingerprint.mjs says how).
import raw from "@/data/teach/bundle.json";
import type { Explain, Exercise, Lesson, Option, PlacementItem, Target, TeachBundle, TeachConfig, Word } from "@/teach/engine/types";

/** The free Edge voice of each role. The model audio (words, examples, speaking, listening questions) is fr-FR only; the learners of the
 *  course and the people they meet have Swiss and Belgian voices. */
export const TEACH_VOICES: Record<string, string> = {
  F1: "fr-FR-DeniseNeural", // Claire, the teacher; also reads the words, the examples and the speaking sentences
  M1: "fr-FR-HenriNeural", // Bilal; second model voice
  F2: "fr-CH-ArianeNeural", // Ayesha
  M2: "fr-BE-GerardNeural", // Karim
  C1: "fr-FR-EloiseNeural", // Léa, 9 years old
  F3: "fr-BE-CharlineNeural", // secretary, passer-by, waitress, shop assistant, landlady, agent
  M3: "fr-CH-FabriceNeural", // officer, ticket clerk, butcher, waiter, doctor
};
/** Measured 28 Dec 2026: Microsoft now answers with ONE recording for Denise and Eloise (0.999 the same sound), so the child would speak with
 *  the teacher's voice. Raised by 50 Hz she has a voice of her own (about 281 Hz, the teacher 213 Hz). */
export const TEACH_PITCH: Record<string, string> = { C1: "+50Hz" };
/** Who opens the AI conversation, read from the start of the lesson's role text. */
const ROLES: [RegExp, string][] = [
  [/^Claire Martin(?!\p{L})/u, "F1"], [/^Karim Benali(?!\p{L})/u, "M2"], [/^(Dr Moreau|A polite ticket clerk|A friendly halal butcher|A polite waiter)(?!\p{L})/u, "M3"],
  [/^(The secretary|A friendly woman in a street|A friendly shop assistant|A polite landlady|A polite agent)(?!\p{L})/u, "F3"],
];
export const talkVoice = (role: string) => ROLES.find(([r]) => r.test(role))?.[1] ?? "nobody";
/** The units a review question names in its own words, "Review (Unit 6). …" → [6]. */
export const namedUnits = (prompt: string): number[] => (/^Review \(Units? ([^)]*)\)/.exec(prompt)?.[1].match(/\d+/g) ?? []).map(Number);

/** One word alone is said a little slower: at normal speed it is too short to learn from. */
export const WORD_RATE = "-20%";

/** Letters, digits and the marks of a normal French sentence (the space before ? ! : ; is U+00A0). ＿ is the gap of an exercise. */
const FRENCH = /^[A-Za-zÀÂÇÈÉÊËÎÏÔÙÛÜŒàâçèéêëîïôùûüœ0-9 \u00a0=.,;:?!%€()/'«»…–—＿-]+$/;

export const TEACH: TeachConfig = {
  spaced: true,
  lang: "fr",
  langTag: "fr-FR",
  languageName: "French (France)",
  audioBase: "/teach/audio",
  voices: Object.keys(TEACH_VOICES),
  checkTarget: (t, _level, where) => [
    ...(t.text === t.text.normalize("NFC") && FRENCH.test(t.text) ? [] : [`${where}: "${t.text}" holds a sign that is not written in French`]),
    // A question, an exclamation, a colon and a semicolon have a no-break space before them, so the mark never begins a line alone.
    ...(/[^\u00a0?!][?!:;]/.test(t.text) ? [`${where}: "${t.text}" has no no-break space before ? ! : or ;`] : []),
    ...(t.reading === undefined ? [] : [`${where}: French has no reading line (the clip is the model)`]),
  ],
  lessonLevelName: (level) => level,
  placementLevelName: (level) => level,
  // There is only the A1 course. A learner who did not pass A1 begins at Unit 1. One who passed it is told honestly that the lessons for A2 and
  // B1 do not exist yet, and is offered the A1 review (the pack's placement policy). When those lessons exist, give their level here.
  startAfter: (passed) => (passed === 0 ? "A1" : null),
};

/** How the taught language is marked up on every screen (the classes are in globals.css). French can be told apart from the explanation
 *  only inside Arabic. The pattern takes a whole run ("Comment vous appelez-vous ?") as ONE piece, so its words stay in order in a right-to-left line. */
export const TARGET_STYLE = { langTag: TEACH.langTag, textClass: "fr", readingClass: "fr-reading", script: "(?:(?:[0-9][0-9.,]* )?[\\p{Script=Latin}＿—](?:[\\p{Script=Latin}\\p{M}0-9＿.,;?!:/…–—()'‿€ \\u00a0-]*[\\p{Script=Latin}0-9＿?!…'€])?)", scriptIn: ["ar"] as const, spaced: TEACH.spaced };

/** The served lessons. IMPORTED, so the build always ships them with the code. Empty until the verified pack is imported. */
export const LESSONS = raw as unknown as TeachBundle;
export const LESSONS_IN = LESSONS.packVersion !== null && LESSONS.lessons.length > 0;
/** The review lesson that a learner placed above the lessons is offered. */
export const REVIEW_ID = LESSONS.lessons.find((l) => l.kind === "review")?.id ?? null;
export const lessonById = (id: string): Lesson | null => LESSONS.lessons.find((l) => l.id === id) ?? null;

const WORDS = new Map<string, Word>(LESSONS.lessons.flatMap((l) => l.words.map((w) => [w.id, w] as const)));
const GRAMMAR = new Map<string, string>(LESSONS.lessons.flatMap((l) => l.grammar.map((g) => [g.id, g.title.en] as const)));
export const wordById = (id: string) => WORDS.get(id) ?? null;
/** For a screen: a grammar point in the learner's own language, a word as it is. */
export const focusOf = (id: string): Explain | null => { const w = WORDS.get(id)?.text; return w ? { en: w, "ur-Latn": w, ar: w } : LESSONS.lessons.flatMap((l) => l.grammar).find((g) => g.id === id)?.title ?? null; };
/** What the AI is told about a weak id. Unknown ids (an older pack) give null and are left out. */
export const labelOf = (id: string): string | null => WORDS.get(id)?.text ?? GRAMMAR.get(id) ?? null;

/** For the browser: clip ids become addresses; a clip that is not ear-checked has none. */
export function clientTarget<T extends Target>(t: T): T {
  const a = t.audio ? LESSONS.audio[t.audio] : undefined;
  return { ...t, audio: a?.earCheck === "PASS" ? `${TEACH.audioBase}/${a.file}` : undefined };
}

export type ClientExercise = Pick<Exercise, "id" | "type" | "prompt" | "show"> & { hear?: string[]; options?: Option[]; pieces?: Target[] };
export type ClientLesson = Pick<Lesson, "id" | "title" | "goal" | "words" | "grammar" | "notes" | "dialogues" | "speaking"> & { level: string; exercises: ClientExercise[]; talk: { scene: Lesson["talk"]["scene"]; opening: Target } };

export const clientExercise = (e: Exercise): ClientExercise => ({ id: e.id, type: e.type, prompt: e.prompt, show: e.show, hear: e.hear?.map((t) => clientTarget(t).audio ?? ""), ...(e.type === "CHOICE" ? { options: e.options } : e.type === "ORDER" ? { pieces: e.pieces } : {}) });
/** After a missed review question: where to go back to. */
export const backTo = (e: Exercise): { id: string; title: Lesson["title"] }[] => (e.back ?? []).flatMap((id) => { const l = lessonById(id); return l ? [{ id, title: l.title }] : []; });
/** No key, no reason, no provenance, and nothing of the AI's instructions leaves the server. */
export function clientLesson(l: Lesson): ClientLesson {
  return {
    id: l.id, level: TEACH.lessonLevelName(l.level), title: l.title, goal: l.goal,
    words: l.words.map(clientTarget), grammar: l.grammar.map((g) => ({ ...g, examples: g.examples.map(clientTarget) })),
    notes: l.notes, dialogues: l.dialogues.map((d) => ({ title: d.title, lines: d.lines.map(clientTarget) })), speaking: l.speaking.map(clientTarget),
    exercises: l.exercises.map(clientExercise),
    talk: { scene: l.talk.scene, opening: clientTarget(l.talk.opening) },
  };
}
export type ClientPlacement = Pick<PlacementItem, "id" | "prompt" | "show" | "options" | "plays"> & { hear?: string[] };
export const clientPlacement = (i: PlacementItem): ClientPlacement => ({ id: i.id, prompt: i.prompt, show: i.show, options: i.options, ...(i.hear ? { hear: i.hear.map((t) => clientTarget(t).audio ?? ""), plays: i.plays } : {}) });

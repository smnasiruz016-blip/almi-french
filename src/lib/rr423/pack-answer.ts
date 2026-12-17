// RR-450 · a pack task shows its model answers only after the learner has answered. Shared by the server action and the form.
export const MIN_PACK_WORDS = 5;

/** Words in a learner's answer (tokens that hold a letter or a digit). */
export function packWords(s: string): number {
  return s.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
}

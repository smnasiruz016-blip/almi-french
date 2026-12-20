// RR-450 · a pack task shows its model answers only after the learner has answered. Shared by the server action and the form.
export const MIN_PACK_WORDS = 5;

/** Words in a learner's answer (tokens that hold a letter or a digit). */
export function packWords(s: string): number {
  return s.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
}

/** RR-483 · the same count with every elision split off ("l'homme" = 2, "jusqu'à" = 2). The official pages do not say how an
 *  elided word is counted, so the word counter shows BOTH counts. Same rule: a piece counts only if it holds a letter or a digit. */
export function packWordsElisionSplit(s: string): number {
  return s
    .split(/\s+/)
    .flatMap((t) => t.split(/(?<=\b(?:[cdjlmnst]|qu|jusqu|lorsqu|puisqu|quoiqu|presqu)['’])/iu))
    .filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
}

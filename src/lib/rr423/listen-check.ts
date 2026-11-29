/**
 * RR-423 G5 · the listen check's judgement, the same pass rule as RR-420: offline faster-whisper wrote down what each clip SAYS;
 * a clip passes when the transcript holds at least LISTEN_MIN_RECALL of the script's words, in order, AND no run of more than
 * LISTEN_MAX_GAP script words is missing (a cut-off line leaves a long run missing even when the recall is high).
 *
 * Normalisation, the same on both sides: lower case; punctuation, hyphens and apostrophes split words; numbers become French
 * words ("71" → "soixante et onze", "06 22" → "zéro six vingt deux"), "€" → "euros", "%" → "pour cent". Pure.
 */
export const LISTEN_MIN_RECALL = 0.85;
export const LISTEN_MAX_GAP = 6;

const U = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
const T = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante"];

/** a whole number (0 – 999 999) in French words, hyphens as spaces (the comparison splits on them anyway) */
export function frNumber(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999) return String(n);
  if (n < 20) return U[n];
  if (n < 70) { const t = Math.floor(n / 10), u = n % 10; return u === 0 ? T[t] : u === 1 ? `${T[t]} et un` : `${T[t]} ${U[u]}`; }
  if (n < 80) return n === 71 ? "soixante et onze" : `soixante ${U[n - 60]}`;
  if (n < 100) return n === 80 ? "quatre vingts" : `quatre vingt ${U[n - 80]}`;
  if (n < 1000) { const h = Math.floor(n / 100), r = n % 100; const c = h === 1 ? "cent" : `${U[h]} cent${r === 0 ? "s" : ""}`; return r ? `${c} ${frNumber(r)}` : c; }
  const k = Math.floor(n / 1000), r = n % 1000;
  const m = k === 1 ? "mille" : `${frNumber(k)} mille`;
  return r ? `${m} ${frNumber(r)}` : m;
}
/** a group with a leading 0 ("06") is said digit by digit ("zéro six"); any other number as one number */
const say = (d: string) => (/^0\d/.test(d) ? d.split("").map((c) => U[Number(c)]).join(" ") : frNumber(Number(d)));

export function listenWords(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/€/g, " euros ")
    .replace(/%/g, " pour cent ")
    .replace(/(\d)[:.,](\d)/g, "$1 $2")
    .replace(/(\d)\s?h\s?(\d)/g, "$1 heures $2")
    .replace(/(\d)\s?h\b/g, "$1 heures") // "à 11h" = "à onze heures"
    .replace(/(\d)\s?kg\b/g, "$1 kilo") // "1 kg" = "un kilo"
    .replace(/([a-zà-ÿœ])(\d)/g, "$1 $2")
    .replace(/(\d)([a-zà-ÿœ])/g, "$1 $2")
    .replace(/[^a-z0-9à-ÿœ\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((w) => (/^\d+$/.test(w) ? say(w).split(/[\s-]+/) : [w]))
    .map((w) => w.replace(/^quatre-vingts$/, "quatre vingts"));
}

function align(a: string[], b: string[]): { matched: number; longestGap: number } {
  const dp = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  const hit = new Array<boolean>(a.length).fill(false);
  for (let i = a.length, j = b.length; i > 0 && j > 0; ) {
    if (a[i - 1] === b[j - 1]) { hit[i - 1] = true; i--; j--; } else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--;
  }
  let gap = 0, run = 0;
  for (const h of hit) { run = h ? 0 : run + 1; gap = Math.max(gap, run); }
  return { matched: dp[a.length][b.length], longestGap: gap };
}

export function judgeClip(script: string, heard: string): { ok: boolean; recall: number; longestGap: number } {
  const want = listenWords(script);
  const got = listenWords(heard);
  if (!want.length) return { ok: false, recall: 0, longestGap: 0 };
  const { matched, longestGap } = align(want, got);
  const recall = matched / want.length;
  return { ok: recall >= LISTEN_MIN_RECALL && longestGap <= LISTEN_MAX_GAP, recall: Math.round(recall * 1000) / 1000, longestGap };
}

/**
 * RR-423 G5 · free pre-rendered Compréhension-orale audio with Edge voices: fr-CA for TCF Canada and TEF Canada, fr-FR for
 * DELF / DALF (and for the live shared items, which serve every door). No key, no account, no cost.
 *
 * A clip is a list of LINES, each spoken by one voice. A line's text is exactly the script's text with the speaker label taken
 * off ("FEMME : Bonjour" → "Bonjour"); nothing is reworded, added or dropped. A clip's id is the sha256 of its lines (voice +
 * text), so changed text can never play an old clip.
 *
 * VOICES (what the free service really offers, tested 29 Nov 2026): fr-CA has ONE female voice (Sylvie) and three male (Antoine,
 * Jean, Thierry); fr-FR has two adult female (Denise, Vivienne) and two male (Henri, Remy). When a clip has more speakers of one
 * gender than there are voices, the extra speaker gets the first voice at a lower pitch ("@-12Hz"), so every speaker still sounds
 * different. The report lists how many clips needed this.
 *
 * GENDER comes from the role: a gendered noun (FEMME, ANIMATRICE, VENDEUR …), a first name, or, for a role that is the same in
 * both genders (JOURNALISTE, VOIX, ÉCONOMISTE …), the script's own words ("la journaliste", "Madame …"). When nothing says it,
 * the speaker is given the gender opposite to the other speaker of the clip (so the two voices differ), or, alone, a fixed
 * choice by the clip's key; such a speaker is marked `genderBy: "rule"` and counted in the report.
 * Pure: no network, no file access.
 */
import { createHash } from "node:crypto";

export type Accent = "fr-CA" | "fr-FR";
export type Gender = "F" | "M";
export const VOICES: Record<Accent, Record<Gender, string[]>> = {
  "fr-CA": { F: ["fr-CA-SylvieNeural"], M: ["fr-CA-AntoineNeural", "fr-CA-JeanNeural", "fr-CA-ThierryNeural"] },
  "fr-FR": { F: ["fr-FR-DeniseNeural", "fr-FR-VivienneMultilingualNeural"], M: ["fr-FR-HenriNeural", "fr-FR-RemyMultilingualNeural"] },
};
/** overflow pitches for an extra speaker of one gender (the voice id carries it after "@": the renderer passes it to edge-tts) */
const EXTRA_PITCH = ["-12Hz", "+10Hz", "-22Hz"];

export type Line = { voice: string; text: string };
export type Speaker = { label: string; gender: Gender; genderBy: "role" | "name" | "script" | "live-voice" | "rule"; voice: string };
export type Clip = { id: string; lines: Line[]; speakers: Speaker[] };

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const clipIdOf = (lines: Line[]) => sha(JSON.stringify(lines.map((l) => [l.voice, l.text]))).slice(0, 24);
export const spokenText = (lines: Line[]) => lines.map((l) => l.text).join("\n");

/** a speaker label: upper-case (accents too), spaces, digits, dots, apostrophes or hyphens, then " :" or ":", at a line start */
export const LABEL = /^([A-ZÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒ][A-ZÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒ0-9 .'’\-]*?)\s*:\s+/;

const F_ROLE = new Set(["FEMME", "GRAND-MÈRE", "MÈRE", "SŒUR", "FILLE", "DAME", "CLIENTE", "MARCHANDE", "PATIENTE", "CANDIDATE", "ÉTUDIANTE", "AMIE", "VOISINE", "HABITANTE", "DIRECTRICE", "INVITÉE", "EMPLOYÉE"]);
const M_ROLE = new Set(["HOMME", "GRAND-PÈRE", "PÈRE", "FRÈRE", "FILS", "MONSIEUR", "CLIENT", "MARCHAND", "PATIENT", "CANDIDAT", "ÉTUDIANT", "AMI", "VOISIN", "HABITANT", "CHEF", "INVITÉ", "EMPLOYÉ"]);
/** the same word in both genders: the script must say which */
const EPICENE = /^(JOURNALISTE|VOIX|ANNONCE|CRITIQUE|ÉCONOMISTE|PHILOSOPHE|POLITOLOGUE|SOCIOLOGUE|SECRÉTAIRE|PSYCHOLOGUE|LIBRAIRE|ARCHITECTE|ATHLÈTE|URBANISTE|VÉTÉRINAIRE|FLEURISTE|RÉCEPTIONNISTE|ÉLÈVE|COLLÈGUE|MÉDECIN|SPÉCIALISTE|ARTISTE|LINGUISTE|CINÉASTE|BÉNÉVOLE|PÉDAGOGUE|RESPONSABLE|TOURISTE|ESSAYISTE|CLIMATOLOGUE|REPORTER|NARRATEUR|NARRATRICE)$/;
const F_NAMES = new Set(["INÈS", "CLAIRE", "LAURA", "JULIE", "ZOÉ", "LUCIE", "SARAH", "HÉLÈNE", "MATHILDE", "ALICE", "CLÉMENCE", "AMANDINE", "CHANTAL", "NADIA", "LÉA", "CAMILLE", "ANNA", "JEANNE", "SOPHIE", "EMMA", "MARIE", "NATHALIE", "ISABELLE", "MARINE", "CHLOÉ", "MANON", "PAULINE", "ÉLODIE", "AMÉLIE"]);
const M_NAMES = new Set(["RAPHAËL", "RÉMI", "ANTOINE", "GABRIEL", "BERTRAND", "PAUL", "GÉRARD", "BRUNO", "TOM", "THOMAS", "SAMI", "MAX", "MARC", "LUCAS", "KARIM", "LÉON", "HUGO", "NICOLAS", "PIERRE", "JULIEN", "MAXIME", "ÉRIC", "OLIVIER", "LOUIS", "JEAN", "YVES", "MEHDI", "KARIM"]);

const lower = (s: string) => s.toLowerCase();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** the gender a role word itself gives (or null when the word is the same in both genders) */
export function roleGender(label: string): { g: Gender; by: Speaker["genderBy"] } | null {
  const L = label.toUpperCase().replace(/\s+\d+$/, "").trim();
  if (F_NAMES.has(L)) return { g: "F", by: "name" };
  if (M_NAMES.has(L)) return { g: "M", by: "name" };
  if (F_ROLE.has(L)) return { g: "F", by: "role" };
  if (M_ROLE.has(L)) return { g: "M", by: "role" };
  if (EPICENE.test(L)) return null;
  if (/(EUSE|TRICE|IÈRE|ÈRE|IENNE|ENNE|ÉE|ANTE|ENTE|ESSE|ONNE)$/.test(L)) return { g: "F", by: "role" };
  if (/(EUR|IER|IEN|É|ANT|ENT|AND|ER|ON|IN|AL|AIRE|ISTE|OGUE)$/.test(L)) return /(AIRE|ISTE|OGUE)$/.test(L) ? null : { g: "M", by: "role" };
  return null;
}

/** what the script says about an epicene role: "la journaliste" / "une économiste" → F, "le journaliste" / "un économiste" → M */
export function scriptGender(label: string, context: string): Gender | null {
  const w = esc(lower(label.replace(/\s+\d+$/, "")));
  const f = new RegExp(`\\b(la|une|cette|notre|votre)\\s+${w}(?![\\p{L}])`, "iu").test(context);
  const m = new RegExp(`\\b(le|un|ce|cet)\\s+${w}(?![\\p{L}])`, "iu").test(context);
  if (f && !m) return "F";
  if (m && !f) return "M";
  return null;
}

const offsetOf = (key: string) => parseInt(sha(key).slice(0, 8), 16);

/** each speaker (in order of first appearance) gets its own voice of its gender and accent */
export function assignVoices(speakers: { label: string; gender: Gender }[], accent: Accent, key: string): Map<string, string> {
  const pool = VOICES[accent];
  const used: Record<Gender, number> = { F: 0, M: 0 };
  const out = new Map<string, string>();
  for (const s of speakers) {
    if (out.has(s.label)) continue;
    const list = pool[s.gender];
    const k = used[s.gender]++;
    const start = offsetOf(key + s.gender) % list.length;
    if (k - list.length >= EXTRA_PITCH.length) throw new Error(`${key}: too many ${s.gender} speakers in one clip`);
    out.set(s.label, k < list.length ? list[(start + k) % list.length] : `${list[start]}@${EXTRA_PITCH[k - list.length]}`);
  }
  return out;
}

function finish(rows: { label: string; text: string }[], resolved: Speaker[], accent: Accent, key: string): Clip {
  const voices = assignVoices(resolved, accent, key);
  const lines = rows.map((r) => ({ voice: voices.get(r.label)!, text: r.text }));
  if (lines.some((l) => !l.text)) throw new Error(`${key}: a speaker turn with no words`);
  return { id: clipIdOf(lines), lines, speakers: resolved.map((s) => ({ ...s, voice: voices.get(s.label)! })) };
}

function resolve(labels: string[], context: string, key: string): Speaker[] {
  const out: Speaker[] = labels.map((label) => {
    const r = roleGender(label);
    if (r) return { label, gender: r.g, genderBy: r.by, voice: "" };
    const s = scriptGender(label, context);
    return s ? { label, gender: s, genderBy: "script" as const, voice: "" } : { label, gender: "F" as Gender, genderBy: "rule" as const, voice: "" };
  });
  // nothing says it: opposite to a known speaker of the clip (two different voices), else a fixed choice by the clip's key
  for (const [i, s] of out.entries()) {
    if (s.genderBy !== "rule") continue;
    const known = out.find((o) => o.genderBy !== "rule");
    s.gender = known ? (known.gender === "F" ? "M" : "F") : (offsetOf(key + i) % 2 === 0 ? "F" : "M");
  }
  return out;
}

/** a script with "LABEL : text" lines; a line without a label continues the speaker before it; no label at all = one narrator */
/** "DIALOGUE 3 — " / "DOCUMENT 2 — ": a numbered header at the start of a line. It is said (the learner must know which dialogue
 *  or document is playing), word for word, by its own neutral voice; it is not a speaker label. */
export const NUMBERED = /^((?:DIALOGUE|DOCUMENT|MESSAGE|ANNONCE|EXTRAIT|ENREGISTREMENT|SITUATION)\s+\d+)\s*[—–-]\s*/;
export const HEADER_VOICE_LABEL = "NUMÉRO";
/** a second speaker inside one line: "… à droite ? FEMME: Non, …" (an upper-case label right after an end of sentence) */
const MID_LABEL = /(?<=[.?!…»])\s+([A-ZÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒ][A-ZÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒ'’\-]{2,}(?: [A-ZÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒ'’\-]{2,})?)\s?:\s+/g;

export function clipForScript(body: string, context: string, accent: Accent, key: string): Clip {
  const rows: { label: string; text: string }[] = [];
  const turn = (l: string) => {
    // split a line at every mid-line speaker label; the first piece keeps the line's own label (or continues the speaker before)
    const pieces: { label: string | null; text: string }[] = [];
    let last = 0, label: string | null = null;
    for (const m of l.matchAll(MID_LABEL)) {
      pieces.push({ label, text: l.slice(last, m.index).trim() });
      label = m[1];
      last = (m.index ?? 0) + m[0].length;
    }
    pieces.push({ label, text: l.slice(last).trim() });
    for (const p of pieces) {
      if (!p.text) continue;
      const own = p.label === null ? LABEL.exec(p.text) : null;
      if (p.label) rows.push({ label: p.label, text: p.text });
      else if (own) rows.push({ label: own[1].trim(), text: p.text.slice(own[0].length).trim() });
      else rows.push({ label: rows.length ? rows[rows.length - 1].label : "VOIX", text: p.text });
    }
  };
  for (const raw of body.split("\n")) {
    const l = raw.trim();
    if (!l) continue;
    const h = NUMBERED.exec(l);
    if (h) { rows.push({ label: HEADER_VOICE_LABEL, text: h[1] }); turn(l.slice(h[0].length)); }
    else turn(l);
  }
  if (!rows.length) throw new Error(`${key}: empty script`);
  const hasHeaders = rows.some((r) => r.label === HEADER_VOICE_LABEL);
  if (!hasHeaders) {
    const labels = [...new Set(rows.map((r) => r.label))];
    return finish(rows, resolve(labels, context, key), accent, key);
  }
  // several numbered dialogues / documents in one clip: each is its own cast. The header ("DIALOGUE 3") has one neutral voice for
  // the whole clip; inside each dialogue every speaker gets a different voice, never the header's.
  const seg: number[] = [];
  let s = 0;
  for (const r of rows) { if (r.label === HEADER_VOICE_LABEL) s++; seg.push(s); }
  const speakerLabels = [...new Set(rows.filter((r) => r.label !== HEADER_VOICE_LABEL).map((r) => r.label))];
  const genders = new Map(resolve(speakerLabels, context, key).map((x) => [x.label, x]));
  const hg: Gender = offsetOf(key + "header") % 2 === 0 ? "F" : "M";
  const headerVoice = VOICES[accent][hg][offsetOf(key + "hv") % VOICES[accent][hg].length];
  const voiceOf = new Map<string, string>();
  for (let k = 0; k <= s; k++) {
    const cast = [...new Set(rows.filter((r, i) => seg[i] === k && r.label !== HEADER_VOICE_LABEL).map((r) => r.label))];
    const used: Record<Gender, number> = { F: 0, M: 0 };
    for (const label of cast) {
      const g = genders.get(label)!.gender;
      const free = VOICES[accent][g].filter((v) => v !== headerVoice);
      const n = used[g]++;
      const start = offsetOf(`${key}|${k}|${g}`) % Math.max(1, free.length);
      const base = free.length ? free[(start + n) % free.length] : VOICES[accent][g][0];
      const extra = n - free.length;
      if (extra >= EXTRA_PITCH.length) throw new Error(`${key}: too many ${g} speakers in dialogue ${k}`);
      voiceOf.set(`${k}|${label}`, extra < 0 ? base : `${free[start % Math.max(1, free.length)] ?? base}@${EXTRA_PITCH[extra]}`);
    }
  }
  const lines = rows.map((r, i) => ({ voice: r.label === HEADER_VOICE_LABEL ? headerVoice : voiceOf.get(`${seg[i]}|${r.label}`)!, text: r.text }));
  if (lines.some((l) => !l.text || !l.voice)) throw new Error(`${key}: a turn with no words or no voice`);
  const speakers: Speaker[] = [{ label: HEADER_VOICE_LABEL, gender: hg, genderBy: "rule", voice: headerVoice }];
  for (const [k2, v] of voiceOf) { const label = k2.split("|")[1]; const g = genders.get(label)!; speakers.push({ ...g, label: `${label} (${k2.split("|")[0]})`, voice: v }); }
  return { id: clipIdOf(lines), lines, speakers };
}

/** DALF C2 recordings: the pack's "> **LABEL :** text" lines (markdown bold and the quote mark taken off, nothing else) */
export function scriptFromPackQuote(lines: string[]): string {
  return lines.map((l) => l.replace(/^>\s?/, "").replace(/^\*\*([^*]+?)\s*:\*\*\s*/, "$1 : ")).join("\n");
}

// ───────────────────────── the live bank (scripts/seed/a1–c2.ts, 96 listening items) ─────────────────────────

const OPENAI_GENDER: Record<string, Gender | null> = { nova: "F", shimmer: "F", echo: "M", onyx: "M", fable: "M", alloy: null };

/** A live item: cut at every "Role :" mark of its own speakers (the old on-demand path's split); with one speaker, one line.
 *  Words before the first mark are kept (given to the first speaker). Gender from the voice the live item gave the role. */
export function clipForLive(script: string, speakers: { role: string; voice: string }[], key: string): Clip {
  const sp: Speaker[] = speakers.map((s, i) => {
    const g = OPENAI_GENDER[s.voice];
    if (g) return { label: s.role, gender: g, genderBy: "live-voice", voice: "" };
    const r = roleGender(s.role);
    return { label: s.role, gender: r?.g ?? (i % 2 ? "M" : "F"), genderBy: r ? r.by : "rule", voice: "" };
  });
  if (!sp.length) sp.push({ label: "VOIX", gender: "F", genderBy: "rule", voice: "" });
  let rows: { label: string; text: string }[] = [];
  if (sp.length >= 2) {
    const re = new RegExp(`(${sp.map((s) => esc(s.label)).join("|")})\\s*:\\s*`, "g");
    const marks: { role: string; at: number; end: number }[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(script)) !== null) marks.push({ role: m[1], at: m.index, end: m.index + m[0].length });
    if (marks.length >= 2) {
      const pre = script.slice(0, marks[0].at).trim();
      if (pre) rows.push({ label: sp[0].label, text: pre });
      marks.forEach((mk, i) => {
        const text = script.slice(mk.end, i + 1 < marks.length ? marks[i + 1].at : script.length).trim();
        if (text) rows.push({ label: mk.role, text });
      });
    }
  }
  if (!rows.length) rows = [{ label: sp[0].label, text: script.trim() }];
  const used = sp.filter((s) => rows.some((r) => r.label === s.label));
  return finish(rows, used, "fr-FR", key);
}

export const testClipKey = (exam: string, test: number, teil: number, text: number) => `${exam}-t${test}-co-teil${teil}-text${text + 1}`;
export const c2ClipKey = (n: number) => `dalf-c2-enregistrement${n}`;
export const liveKey = (level: string, title: string) => `live:${level}:${title}`;
export const clipUrl = (id: string) => `/audio/french/${id}.mp3`;

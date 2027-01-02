/**
 * RR-483 · THE OFFICIAL FORMAT, frozen from C:\Projects\_handoffs\factory\AlmiFrench\FRENCH_official_specs_2026-12.md (compiled
 * 2026-12-18 from official exam-body and government pages only; every source below was read on 2026-12-18). This file is the one
 * place the product reads item counts, timers, word limits, NCLC tables, exam-day facts and the France 2026 rules from; the RR-483
 * gate (scripts/gates/rr483-french-gate.mts) checks the bank, the NCLC engine tables and the pages against it.
 *
 * WHAT IS NOT HERE ON PURPOSE (UNCONFIRMED in the specs, so never shown as fact):
 *   - TEF Canada EO preparation time (CCI does not state one): `prepSeconds: null`.
 *   - How often TEF Canada plays a CO recording: `plays: null` (AlmiFrench's exam mode plays it once, and says it is our choice).
 *   - The TEF NCLC chart for tests sat 1 Oct 2019 – 10 Dec 2023 (values not extracted): no table, a plain "not shown" line.
 *   - TCF score → CEFR bands (FEI grid not parsed).
 * Pure data: no database, no network.
 */

export const SPECS_FILE = "FRENCH_official_specs_2026-12.md";
export const CHECKED_ON = "2027-01-02";

export const SOURCES = {
  "FEI-TCFCA": "https://www.france-education-international.fr/test/tcf-canada?langue=fr",
  "FEI-TCFIRN": "https://www.france-education-international.fr/test/tcf-irn?langue=fr",
  "FEI-TCFTP": "https://www.france-education-international.fr/test/tcf-tout-public?langue=fr",
  "FEI-RES": "https://www.france-education-international.fr/article/comprendre-mes-resultats-au-tcf",
  "FEI-EVAL": "https://www.france-education-international.fr/article/evaluation-epreuves-tcf",
  "FEI-DELF": "https://www.france-education-international.fr/diplome/delf-tout-public/niveau-a1",
  "FEI-DALF": "https://www.france-education-international.fr/article/dalf-c1",
  "CCI-TEFCA": "https://www.lefrancaisdesaffaires.fr/en/candidate/test-evaluation-francais/tef-canada/presentation/",
  "CCI-TEFCA-R": "https://www.lefrancaisdesaffaires.fr/en/candidate/test-evaluation-francais/tef-canada/results/",
  "CCI-IRN": "https://www.lefrancaisdesaffaires.fr/en/candidate/test-evaluation-francais/tef-irn/presentation/",
  "CCI-IRN-CHG": "https://www.lefrancaisdesaffaires.fr/en/tef-irn-changes-on-april-1-2025/",
  "IRCC-EQ": "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/atlantic-immigration/language-testing.html",
  "IRCC-EE": "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/language-test.html",
  "SP-TITRE": "https://www.service-public.gouv.fr/particuliers/vosdroits/F34501?lang=fr",
  "SP-NAT": "https://www.service-public.gouv.fr/particuliers/vosdroits/F11926?lang=en",
  LEGI: "https://www.legifrance.gouv.fr/loda/id/JORFTEXT000053164492",
} as const;
export type SourceId = keyof typeof SOURCES;

// ───────────────────────── format per exam version ─────────────────────────

export type ObjectiveSection = { code: "CO" | "CE" | "MSL"; name: string; items: number; minutes: number; note?: string };
export type WritingTask = { label: string; task: string; min: number; max: number | null; minutes?: number; minIsApprox?: boolean };
export type SpeakingTask = { label: string; task: string; /** task time in seconds: INCLUDES the prep, unless prepBefore */ totalSeconds: number; /** null = UNCONFIRMED */ prepSeconds: number | null; /** DELF/DALF: the preparation comes before the timed oral */ prepBefore?: boolean; /** RR-495: what the official time covers, shown next to it wherever the timer is (DALF: the whole slot with the examiners) */ slotLabel?: string };

/** RR-495 · owner GREEN (20 Dec 2026): the DALF C1/C2 oral runs on the official 30-minute slot, and every page that shows its timer says
 *  what those 30 minutes are (FEI: C1 "30 minutes"; C2 "La passation avec les examinateurs dure 30 minutes maximum"). */
export const DALF_ORAL_SLOT_LABEL = "whole oral slot with the examiners (official)";
export type ExamFormat = {
  key: string;
  name: string;
  /** src/lib/french/exams.ts ids this format is shown for */
  examIds: string[];
  source: SourceId;
  objective: ObjectiveSection[];
  writing: { minutes: number; tasks: WritingTask[]; optional?: boolean };
  speaking: { minutes: number | string; tasks: SpeakingTask[]; optional?: boolean; prepNote?: string };
  /** how often the exam plays a CO recording; null = not confirmed by the official pages */
  plays: 1 | 2 | null;
  total?: string;
  notes: string[];
};

const min = (m: number, s = 0) => m * 60 + s;

export const FORMATS: ExamFormat[] = [
  {
    key: "tcf-canada", name: "TCF Canada", examIds: ["tcf-canada"], source: "FEI-TCFCA",
    objective: [
      { code: "CO", name: "Compréhension orale", items: 39, minutes: 35, note: "each recording is played once; the question comes after the audio" },
      { code: "CE", name: "Compréhension écrite", items: 39, minutes: 60 },
    ],
    writing: { minutes: 60, tasks: [
      { label: "Tâche 1", task: "Message to describe, narrate or explain, to named recipient(s)", min: 60, max: 120 },
      { label: "Tâche 2", task: "Article, letter or note to several recipients: an experience, with comments or arguments", min: 120, max: 150 },
      { label: "Tâche 3", task: "Compare two points of view from two documents, then give your opinion", min: 120, max: 180 },
    ] },
    speaking: { minutes: 12, tasks: [
      { label: "Tâche 1", task: "Entretien dirigé (guided interview with the examiner)", totalSeconds: min(2), prepSeconds: 0 },
      { label: "Tâche 2", task: "Interaction: obtain information in an everyday situation", totalSeconds: min(5, 30), prepSeconds: min(2) },
      { label: "Tâche 3", task: "Expression d'un point de vue", totalSeconds: min(4, 30), prepSeconds: 0 },
    ], prepNote: "12 minutes including the 2 minutes of preparation for Tâche 2" },
    plays: 1, total: "2 h 47",
    notes: ["CO and CE are scored 100–699; EE and EO are marked /20.", "All four épreuves are compulsory."],
  },
  {
    key: "tcf-irn", name: "TCF IRN (Intégration, Résidence, Nationalité)", examIds: ["tcf-irn"], source: "FEI-TCFIRN",
    objective: [
      { code: "CO", name: "Compréhension orale", items: 25, minutes: 20 },
      { code: "CE", name: "Compréhension écrite", items: 25, minutes: 35 },
    ],
    writing: { minutes: 30, tasks: [
      { label: "Tâche 1", task: "Describe a person, group, place or object in reply to a short message", min: 30, max: 60 },
      { label: "Tâche 2", task: "Narrative of daily activities", min: 40, max: 90 },
      { label: "Tâche 3", task: "Opinion about a place, object or person", min: 40, max: 90 },
    ] },
    speaking: { minutes: 10, tasks: [
      { label: "Tâche 1", task: "Entretien dirigé", totalSeconds: min(3), prepSeconds: 0 },
      { label: "Tâche 2", task: "Interaction", totalSeconds: min(3, 30), prepSeconds: 0 },
      { label: "Tâche 3", task: "Point of view", totalSeconds: min(3, 30), prepSeconds: 0 },
    ] },
    plays: null, total: "1 h 35",
    notes: ["Measures up to B2.", "Result table shows A1, A2 (carte pluriannuelle), B1 (carte de résident), B2 (naturalisation)."],
  },
  {
    key: "tcf-tp", name: "TCF tout public", examIds: ["tcf-tp"], source: "FEI-TCFTP",
    objective: [
      { code: "CO", name: "Compréhension orale", items: 29, minutes: 25 },
      { code: "MSL", name: "Maîtrise des structures de la langue", items: 18, minutes: 15 },
      { code: "CE", name: "Compréhension écrite", items: 29, minutes: 45 },
    ],
    writing: { minutes: 60, optional: true, tasks: [
      { label: "Tâche 1", task: "As TCF Canada Tâche 1", min: 60, max: 120 },
      { label: "Tâche 2", task: "As TCF Canada Tâche 2", min: 120, max: 150 },
      { label: "Tâche 3", task: "As TCF Canada Tâche 3", min: 120, max: 180 },
    ] },
    speaking: { minutes: 12, optional: true, tasks: [
      { label: "Tâche 1", task: "Entretien dirigé", totalSeconds: min(2), prepSeconds: 0 },
      { label: "Tâche 2", task: "Interaction", totalSeconds: min(5, 30), prepSeconds: min(2) },
      { label: "Tâche 3", task: "Point of view", totalSeconds: min(4, 30), prepSeconds: 0 },
    ] },
    plays: null,
    notes: ["EE and EO are optional.", "On computer the QCM has 91 items: 15 extra unscored pilot items (5 per skill)."],
  },
  {
    key: "tef-canada", name: "TEF Canada", examIds: ["tef-canada", "tefaq"], source: "CCI-TEFCA",
    objective: [
      { code: "CE", name: "Compréhension écrite", items: 40, minutes: 60 },
      { code: "CO", name: "Compréhension orale", items: 40, minutes: 40 },
    ],
    writing: { minutes: 60, tasks: [
      { label: "Section A", task: "Continue a news article (fait divers)", min: 80, max: null, minutes: 25 },
      { label: "Section B", task: "Express and justify a point of view", min: 200, max: null, minutes: 35 },
    ] },
    speaking: { minutes: 15, tasks: [
      { label: "Section A", task: "Obtain information (role-play, ask questions)", totalSeconds: min(5), prepSeconds: null },
      { label: "Section B", task: "Argue to convince (role-play)", totalSeconds: min(10), prepSeconds: null },
    ], prepNote: "The official pages do not state a preparation time." },
    plays: null,
    notes: ["Each épreuve is scored 0–699.", "TEF Québec (TEFAQ) has the same épreuves and timings, taken by module."],
  },
  {
    key: "tef-irn", name: "TEF IRN", examIds: ["tef-naturalisation"], source: "CCI-IRN",
    objective: [
      { code: "CE", name: "Compréhension écrite", items: 20, minutes: 30, note: "2 parts × 10" },
      { code: "CO", name: "Compréhension orale", items: 20, minutes: 20, note: "2 parts × 10" },
    ],
    writing: { minutes: 30, tasks: [
      { label: "Section A", task: "Message to a friend asking for news", min: 40, max: null, minutes: 10, minIsApprox: true },
      { label: "Section B", task: "Convince about your motivations", min: 100, max: null, minutes: 20, minIsApprox: true },
    ] },
    speaking: { minutes: 10, tasks: [
      { label: "Section A", task: "Phone call / request for information", totalSeconds: min(5), prepSeconds: null },
      { label: "Section B", task: "Help a friend make a decision", totalSeconds: min(5), prepSeconds: null },
    ] },
    plays: null, total: "1 h 30",
    notes: ["Format changed on 1 April 2025.", "Certifies A1–B2; each test scored out of 499."],
  },
  ...(["A1", "A2", "B1", "B2"] as const).map((lv): ExamFormat => {
    const d = {
      A1: { co: [4, 20], ce: [4, 30], pe: [30, [{ label: "Exercices 1–2", task: "Fill in a form, then write a message", min: 40, max: null }]], po: ["5–7 min", 10, 7, "entretien dirigé / échange d'informations / dialogue simulé"] },
      A2: { co: [4, 25], ce: [4, 30], pe: [45, [{ label: "Texte 1", task: "Short text", min: 60, max: null }, { label: "Texte 2", task: "Short text", min: 60, max: null }]], po: ["6–8 min", 10, 8, "entretien dirigé / monologue suivi / exercice en interaction"] },
      B1: { co: [3, 25], ce: [2, 45], pe: [45, [{ label: "Production écrite", task: "One text", min: 160, max: null }]], po: ["15 min", 10, 15, "entretien dirigé / expression d'un point de vue / exercice en interaction"] },
      B2: { co: [2, 30], ce: [2, 60], pe: [60, [{ label: "Production écrite", task: "One text", min: 250, max: null }]], po: ["20 min", 30, 20, "monologue suivi / exercice en interaction"] },
    }[lv];
    return {
      key: `delf-${lv.toLowerCase()}`, name: `DELF ${lv}`, examIds: [`delf-${lv.toLowerCase()}`], source: "FEI-DELF",
      objective: [
        { code: "CO", name: `Compréhension de l'oral · ${d.co[0]} exercises`, items: d.co[0], minutes: d.co[1] },
        { code: "CE", name: `Compréhension des écrits · ${d.ce[0]} exercises`, items: d.ce[0], minutes: d.ce[1] },
      ],
      writing: { minutes: d.pe[0] as number, tasks: d.pe[1] as WritingTask[] },
      // the oral itself runs d.po[0]; the timer uses its upper bound; the preparation comes BEFORE it (not inside)
      speaking: { minutes: d.po[0] as string, tasks: [{ label: "Production orale", task: d.po[3] as string, totalSeconds: (d.po[2] as number) * 60, prepSeconds: (d.po[1] as number) * 60, prepBefore: true }] },
      plays: null,
      notes: ["Each épreuve /25; pass = 50/100 with at least 5/25 in every épreuve.", "The diploma is valid for life."],
    };
  }),
  {
    key: "dalf-c1", name: "DALF C1", examIds: ["dalf-c1"], source: "FEI-DALF",
    objective: [
      { code: "CO", name: "Compréhension de l'oral · 2 exercises", items: 2, minutes: 40 },
      { code: "CE", name: "Compréhension des écrits · 1 exercise", items: 1, minutes: 50 },
    ],
    writing: { minutes: 150, tasks: [
      { label: "Synthèse", task: "Synthesis of documents", min: 220, max: 240 },
      { label: "Essai argumenté", task: "Argued essay", min: 250, max: null },
    ] },
    speaking: { minutes: 30, tasks: [{ label: "Production orale", task: "Monologue suivi + interaction", totalSeconds: min(30), prepSeconds: min(60), prepBefore: true, slotLabel: DALF_ORAL_SLOT_LABEL }] },
    plays: null,
    notes: ["4 épreuves /25; pass 50/100 with at least 5/25 each.", "The diploma is valid for life."],
  },
  {
    key: "dalf-c2", name: "DALF C2", examIds: ["dalf-c2"], source: "FEI-DALF",
    objective: [],
    writing: { minutes: 210, tasks: [{ label: "Production écrite", task: "Structured text from a dossier of about 2,000 words", min: 700, max: null }] },
    speaking: { minutes: 30, tasks: [{ label: "Compréhension et production orales", task: "Report on audio (played twice) / personal development / debate", totalSeconds: min(30), prepSeconds: min(60), prepBefore: true, slotLabel: DALF_ORAL_SLOT_LABEL }] },
    plays: 2,
    notes: ["2 épreuves /50; pass 50/100 with at least 10/50 each.", "The diploma is valid for life."],
  },
];

export const formatFor = (examId: string) => FORMATS.find((f) => f.examIds.includes(examId)) ?? null;

/** RR-495: the label of the official slot a speaking row is timed on (DALF: "whole oral slot with the examiners (official)"), or null
 *  when the row's preparation and speaking time are not exactly that official task. */
export function officialSlotLabel(examId: string, prepSeconds: number | null | undefined, speakSeconds: number | null | undefined): string | null {
  const f = formatFor(examId);
  if (!f || typeof speakSeconds !== "number") return null;
  const t = f.speaking.tasks.find((x) => x.slotLabel && (x.prepSeconds ?? 0) === (prepSeconds ?? 0) && (x.prepSeconds && !x.prepBefore ? x.totalSeconds - x.prepSeconds : x.totalSeconds) === speakSeconds);
  return t?.slotLabel ?? null;
}
export const formatByKey = (key: string) => FORMATS.find((f) => f.key === key) ?? null;

// ───────────────────────── writing: the official rule for a task, and the word counts ─────────────────────────

export const A1_NON_ATTEINT_WARNING =
  "Below the minimum word count, the official markers can rate the task \"A1 non atteint\" (France Éducation international). Stay inside the range for every task.";
export const TEF_MIN_WARNING = "TEF sets a minimum only (no maximum). A text under the minimum loses marks.";

export type OfficialWritingRule = { exam: string; label: string; min: number; max: number | null; minIsApprox: boolean; source: SourceId; official: true };

/** The official word rule of the writing task an item practises, found by its exam and its own lower bound; null when the item's
 *  target is not one of the exam's official tasks (then the counter calls it an AlmiFrench practice target). */
export function officialWritingRule(examId: string, item: { wordMin?: number | null; wordMax?: number | null; task?: string | null }): OfficialWritingRule | null {
  const f = formatFor(examId);
  if (!f) return null;
  const tasks = f.writing.tasks;
  let t: WritingTask | undefined;
  if (item.task) t = tasks.find((x) => x.label === item.task);
  if (!t && typeof item.wordMin === "number") {
    const exact = tasks.filter((x) => x.min === item.wordMin && (x.max === null || x.max === item.wordMax));
    t = exact.length === 1 ? exact[0] : undefined;
    if (!t) {
      const byMin = tasks.filter((x) => x.min === item.wordMin);
      if (byMin.length === 1 && byMin[0].max === null) t = byMin[0];
    }
  }
  return t ? { exam: f.name, label: t.label, min: t.min, max: t.max, minIsApprox: !!t.minIsApprox, source: f.source, official: true } : null;
}

// ───────────────────────── NCLC (IRCC) ─────────────────────────

export type NclcRow = { nclc: number; ce: [number, number]; ee: [number, number]; co: [number, number]; eo: [number, number] };
/** IRCC-EQ · TCF Canada → NCLC (one chart, no date split). CE and CO are NOT identical: coded separately. */
export const IRCC_TCF: NclcRow[] = [
  { nclc: 10, ce: [549, 699], ee: [16, 20], co: [549, 699], eo: [16, 20] },
  { nclc: 9, ce: [524, 548], ee: [14, 15], co: [523, 548], eo: [14, 15] },
  { nclc: 8, ce: [499, 523], ee: [12, 13], co: [503, 522], eo: [12, 13] },
  { nclc: 7, ce: [453, 498], ee: [10, 11], co: [458, 502], eo: [10, 11] },
  { nclc: 6, ce: [406, 452], ee: [7, 9], co: [398, 457], eo: [7, 9] },
  { nclc: 5, ce: [375, 405], ee: [6, 6], co: [369, 397], eo: [6, 6] },
  { nclc: 4, ce: [342, 374], ee: [4, 5], co: [331, 368], eo: [4, 5] },
];
/** IRCC-EQ · TEF Canada → NCLC, tests taken AFTER 10 December 2023 (0–699). */
export const IRCC_TEF_POST_2023: NclcRow[] = [
  { nclc: 10, ce: [546, 699], ee: [558, 699], co: [546, 699], eo: [556, 699] },
  { nclc: 9, ce: [503, 545], ee: [512, 557], co: [503, 545], eo: [518, 555] },
  { nclc: 8, ce: [462, 502], ee: [472, 511], co: [462, 502], eo: [494, 517] },
  { nclc: 7, ce: [434, 461], ee: [428, 471], co: [434, 461], eo: [456, 493] },
  { nclc: 6, ce: [393, 433], ee: [379, 427], co: [393, 433], eo: [422, 455] },
  { nclc: 5, ce: [352, 392], ee: [330, 378], co: [352, 392], eo: [387, 421] },
  { nclc: 4, ce: [306, 351], ee: [268, 329], co: [306, 351], eo: [328, 386] },
];
/** IRCC-EQ · TEF "Équivalence ancien score" (the pre-30 Sep 2019 scale): what IRCC says to enter in Express Entry. */
export const IRCC_TEF_ANCIEN: NclcRow[] = [
  { nclc: 10, ce: [263, 300], ee: [393, 450], co: [316, 360], eo: [393, 450] },
  { nclc: 9, ce: [248, 262], ee: [371, 392], co: [298, 315], eo: [371, 392] },
  { nclc: 8, ce: [233, 247], ee: [349, 370], co: [280, 297], eo: [349, 370] },
  { nclc: 7, ce: [207, 232], ee: [310, 348], co: [249, 279], eo: [310, 348] },
  { nclc: 6, ce: [181, 206], ee: [271, 309], co: [217, 248], eo: [271, 309] },
  { nclc: 5, ce: [151, 180], ee: [226, 270], co: [181, 216], eo: [226, 270] },
  { nclc: 4, ce: [121, 150], ee: [181, 225], co: [145, 180], eo: [181, 225] },
];
export const ANCIEN_SCORE_NOTE =
  "Express Entry: IRCC asks TEF candidates to enter only the \"Équivalence ancien score\" values printed on the TEF certificate, whatever the test date. Do not enter the /699 scores: IRCC says its system does not support them and an application with wrong scores can be refused.";
export const TEF_2019_2023_UNCONFIRMED =
  "A third IRCC chart exists for TEF tests sat from 1 October 2019 to 10 December 2023. It is not shown here; read it in the IRCC charts linked below.";
export const NCLC_ESTIMATE_LABEL = "AlmiFrench estimate, not an official score";

// ───────────────────────── exam-day facts and France 2026 ─────────────────────────

export type Fact = { text: string; url: string; checkedOn: string };
const fact = (text: string, s: SourceId): Fact => ({ text, url: SOURCES[s], checkedOn: CHECKED_ON });

export const EXAM_DAY_FACTS: Fact[] = [
  fact("TCF: you may retake it as often as you like, with at least 20 days between two sittings.", "FEI-TCFCA"),
  fact("TCF: results arrive within 15 working days.", "FEI-TCFCA"),
  fact("TCF and TEF results are valid for 2 years.", "FEI-TCFCA"),
  fact("TCF (all versions): requests to re-mark EO and EE are suspended for sessions from 1 September 2026; the service is expected back in autumn 2027.", "FEI-TCFCA"),
  fact("DELF and DALF diplomas are valid for life.", "FEI-DELF"),
  fact("Express Entry: TEF or TCF results must be less than 2 years old when you create your profile and when you apply for permanent residence.", "IRCC-EE"),
];

export const FRANCE_2026: Fact[] = [
  fact("First carte de séjour pluriannuelle: French level A2 (under 65; not all categories), for applications from 1 January 2026.", "SP-TITRE"),
  fact("First carte de résident: French level B1 or higher.", "SP-TITRE"),
  fact("Naturalisation (décret) and declaration by marriage: B2 in oral AND written French, from 1 January 2026.", "SP-NAT"),
  fact("A civic exam is now compulsory for these residence cards.", "SP-TITRE"),
  fact("Accepted proof for the residence cards: TCF or TEF (written and oral parts the same day, in person, in one centre); DELF, DALF, DELF Pro, DUEF, DFP, DCL; certain French diplomas (RNCP level 3 or higher).", "SP-TITRE"),
  fact("Accepted proof for nationality: TCF (France Éducation international) or TEF (CCI Paris Île-de-France) less than 2 years old; any diploma attesting B2; the brevet; a level-3 diploma or RNCP 3+.", "SP-NAT"),
  fact("Legal basis for nationality tests: arrêté of 22 December 2025 (JORF 26 December 2025), applying from 1 January 2026.", "LEGI"),
];

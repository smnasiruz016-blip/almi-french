// RR-483c · owner GREEN (20 Dec 2026, evening): "set the 79 live rows' word and timing targets to the OFFICIAL values".
// The 79 rows are the active rows whose live targets had drifted from the seed (RR-483 round 2). Each one is mapped here, by its
// level|skill|title, to the official task it practises: a FORMATS key and task label of ../rr483/official.ts, which holds the
// values and their sources. The numbers are never restated here; they are read from official.ts.
// null = the official source gives no value for this row, so the row is left as it is (see NOT_DONE_REASON). Since RR-495 no row is null:
// the 8 DALF orals map to the official épreuve (FEI: 60 min preparation, then the 30-minute slot with the examiners).
// Pure: no database, no React.
import { formatByKey, type SpeakingTask, type WritingTask } from "../rr483/official";
import { speakingTimingIsOfficial, writingTargetIsOfficial, labelPromptRange, PRACTICE } from "../rr483b/practice-target";

export const OFFICIAL_TASK_OF: ReadonlyMap<string, string | null> = new Map<string, string | null>([
  ["A2|EXPRESSION_ECRITE|TCF — Courriel : remercier pour un cadeau", "tcf-canada|Tâche 1"],
  ["A2|EXPRESSION_ECRITE|TCF — Note : laisser un mot à un voisin", "tcf-canada|Tâche 1"],
  ["A2|EXPRESSION_ECRITE|TCF — Courriel : s'excuser auprès d'un collègue", "tcf-canada|Tâche 1"],
  ["A2|EXPRESSION_ECRITE|TCF — Message : proposer une sortie", "tcf-canada|Tâche 1"],
  ["A2|EXPRESSION_ECRITE|TCF — Courriel : signaler un objet perdu", "tcf-canada|Tâche 1"],
  ["B1|EXPRESSION_ORALE|TCF — Point de vue : la technologie", "tcf-canada|Tâche 3"],
  ["B1|EXPRESSION_ORALE|TCF — Opinion : les écrans et les enfants", "tcf-canada|Tâche 3"],
  ["B1|EXPRESSION_ORALE|TCF — Point de vue : étudier à l'étranger", "tcf-canada|Tâche 3"],
  ["B1|EXPRESSION_ORALE|TCF — Opinion : la publicité", "tcf-canada|Tâche 3"],
  ["B2|EXPRESSION_ECRITE|TEF — Section B : argumenter une opinion", "tef-canada|Section B"],
  ["B2|EXPRESSION_ECRITE|TEF — Section A : lettre de réclamation", "tef-canada|Section A"],
  ["B2|EXPRESSION_ECRITE|TEF — Section B : réagir à une idée", "tef-canada|Section B"],
  ["B2|EXPRESSION_ECRITE|TEF — Section A : message à un collègue", "tef-canada|Section A"],
  ["B2|EXPRESSION_ECRITE|TCF — Tâche 3 : essai argumentatif", "tcf-canada|Tâche 3"],
  ["B2|EXPRESSION_ECRITE|TCF — Tâche 2 : article informatif", "tcf-canada|Tâche 2"],
  ["B2|EXPRESSION_ECRITE|TCF — Tâche 3 : prendre position", "tcf-canada|Tâche 3"],
  ["B2|EXPRESSION_ECRITE|TCF — Tâche 2 : courriel formel", "tcf-canada|Tâche 2"],
  ["B2|EXPRESSION_ECRITE|TEF — Section B : un changement de société", "tef-canada|Section B"],
  ["B2|EXPRESSION_ECRITE|TCF — Tâche 3 : ville et nature", "tcf-canada|Tâche 3"],
  ["B2|EXPRESSION_ORALE|TEF — Section B : donner et défendre son avis", "tef-canada|Section B"],
  ["B2|EXPRESSION_ORALE|TEF — Section A : obtenir une information détaillée", "tef-canada|Section A"],
  ["B2|EXPRESSION_ORALE|TEF — Section B : réagir à un sujet d'actualité", "tef-canada|Section B"],
  ["B2|EXPRESSION_ORALE|TCF — Tâche 3 : exprimer une opinion argumentée", "tcf-canada|Tâche 3"],
  ["B2|EXPRESSION_ORALE|TCF — Tâche 2 : décrire et comparer", "tcf-canada|Tâche 2"],
  ["B2|EXPRESSION_ORALE|TCF — Tâche 3 : un choix de société", "tcf-canada|Tâche 3"],
  ["B2|EXPRESSION_ORALE|TCF — Tâche 2 : raconter une expérience", "tcf-canada|Tâche 2"],
  ["B2|EXPRESSION_ORALE|TEF — Section B : technologie et quotidien", "tef-canada|Section B"],
  ["B2|EXPRESSION_ORALE|TCF — Tâche 3 : l'éducation et le numérique", "tcf-canada|Tâche 3"],
  ["C1|EXPRESSION_ECRITE|DALF C1 — Essai argumenté : culture et marché", "dalf-c1|Essai argumenté"],
  ["C1|EXPRESSION_ECRITE|DALF C1 — Prise de position : l'évaluation à l'université", "dalf-c1|Essai argumenté"],
  ["C1|EXPRESSION_ECRITE|DALF C1 — Essai : la place du silence", "dalf-c1|Essai argumenté"],
  ["C1|EXPRESSION_ECRITE|DALF C1 — Essai : progrès technique et liberté", "dalf-c1|Essai argumenté"],
  ["C1|EXPRESSION_ECRITE|TEF — Expression écrite, section B : opinion argumentée", "tef-canada|Section B"],
  ["C1|EXPRESSION_ECRITE|TEF — Expression écrite, section B : lettre de réclamation", "tef-canada|Section B"],
  ["C1|EXPRESSION_ECRITE|TEF — Expression écrite, section B : prendre parti", "tef-canada|Section B"],
  ["C1|EXPRESSION_ECRITE|TCF — Épreuve d'expression écrite, tâche 3 : comparer deux points de vue", "tcf-canada|Tâche 3"],
  ["C1|EXPRESSION_ECRITE|TCF — Expression écrite, tâche 3 : opinion nuancée", "tcf-canada|Tâche 3"],
  ["C1|EXPRESSION_ECRITE|DALF C1 — Essai : mémoire et oubli", "dalf-c1|Essai argumenté"],
  ["C1|EXPRESSION_ECRITE|TEF — Expression écrite, section B : répondre à une enquête", "tef-canada|Section B"],
  ["C1|EXPRESSION_ORALE|DALF C1 — Monologue suivi : culture et accessibilité", "dalf-c1|Production orale"],
  ["C1|EXPRESSION_ORALE|DALF C1 — Monologue suivi : le travail et le sens", "dalf-c1|Production orale"],
  ["C1|EXPRESSION_ORALE|DALF C1 — Monologue suivi : sobriété et liberté", "dalf-c1|Production orale"],
  ["C1|EXPRESSION_ORALE|TEF — Expression orale, section B : convaincre", "tef-canada|Section B"],
  ["C1|EXPRESSION_ORALE|TEF — Expression orale, section A : obtenir des informations", "tef-canada|Section A"],
  ["C1|EXPRESSION_ORALE|TEF — Expression orale, section B : défendre un choix", "tef-canada|Section B"],
  ["C1|EXPRESSION_ORALE|TEF — Expression orale, section B : réagir à une opinion", "tef-canada|Section B"],
  ["C1|EXPRESSION_ORALE|TCF — Expression orale, tâche 2 : interaction / jeu de rôle", "tcf-canada|Tâche 2"],
  ["C1|EXPRESSION_ORALE|TCF — Expression orale, tâche 2 : convaincre un interlocuteur", "tcf-canada|Tâche 2"],
  ["C1|EXPRESSION_ORALE|DALF C1 — Monologue suivi : la transparence", "dalf-c1|Production orale"],
  ["C1|EXPRESSION_ORALE|TEF — Expression orale, section A : organiser une sortie", "tef-canada|Section A"],
  ["C2|EXPRESSION_ECRITE|DALF C2 — Synthèse argumentée : le travail à l'ère de l'automatisation", "dalf-c2|Production écrite"],
  ["C2|EXPRESSION_ECRITE|DALF C2 — Article critique : faut-il tout patrimonialiser ?", "dalf-c2|Production écrite"],
  ["C2|EXPRESSION_ECRITE|TEF — Essai argumenté : le bien commun face aux intérêts privés", "tef-canada|Section B"],
  ["C2|EXPRESSION_ECRITE|TCF — Texte argumenté : l'utilité des humanités", "tcf-canada|Tâche 3"],
  ["C2|EXPRESSION_ECRITE|DALF C2 — Lettre ouverte : la place du silence dans l'espace public", "dalf-c2|Production écrite"],
  ["C2|EXPRESSION_ECRITE|TEF — Essai : peut-on légiférer sur la mémoire ?", "tef-canada|Section B"],
  ["C2|EXPRESSION_ECRITE|TCF — Texte argumenté : l'anonymat en ligne, liberté ou danger ?", "tcf-canada|Tâche 3"],
  ["C2|EXPRESSION_ECRITE|DALF C2 — Compte rendu critique : un essai sur l'attention", "dalf-c2|Production écrite"],
  ["C2|EXPRESSION_ECRITE|TEF — Essai : faut-il craindre l'uniformisation des cultures ?", "tef-canada|Section B"],
  ["C2|EXPRESSION_ECRITE|TCF — Texte argumenté : la gratuité a-t-elle un prix ?", "tcf-canada|Tâche 3"],
  ["C2|EXPRESSION_ECRITE|DALF C2 — Article : éloge ou critique de la spécialisation ?", "dalf-c2|Production écrite"],
  ["C2|EXPRESSION_ECRITE|TEF — Essai : l'erreur a-t-elle une valeur ?", "tef-canada|Section B"],
  ["C2|EXPRESSION_ECRITE|TCF — Texte argumenté : la transparence est-elle toujours souhaitable ?", "tcf-canada|Tâche 3"],
  ["C2|EXPRESSION_ECRITE|DALF C2 — Tribune : ce que mesurer fait perdre", "dalf-c2|Production écrite"],
  ["C2|EXPRESSION_ECRITE|TEF — Essai : l'hospitalité, devoir ou choix ?", "tef-canada|Section B"],
  ["C2|EXPRESSION_ECRITE|TCF — Texte argumenté : peut-on se passer de frontières ?", "tcf-canada|Tâche 3"],
  ["C2|EXPRESSION_ORALE|DALF C2 — Exposé puis débat : l'art a-t-il des devoirs ?", "dalf-c2|Compréhension et production orales"],
  ["C2|EXPRESSION_ORALE|DALF C2 — Exposé puis débat : la place du numérique à l'école", "dalf-c2|Compréhension et production orales"],
  ["C2|EXPRESSION_ORALE|TEF — Point de vue argumenté : la valeur du temps libre", "tef-canada|Section B"],
  ["C2|EXPRESSION_ORALE|TEF — Point de vue argumenté : faut-il se méfier des chiffres ?", "tef-canada|Section B"],
  ["C2|EXPRESSION_ORALE|TCF — Expression d'un point de vue : tradition et modernité", "tcf-canada|Tâche 3"],
  ["C2|EXPRESSION_ORALE|TCF — Expression d'un point de vue : l'engagement individuel suffit-il ?", "tcf-canada|Tâche 3"],
  ["C2|EXPRESSION_ORALE|DALF C2 — Exposé puis débat : faut-il tout dire ?", "dalf-c2|Compréhension et production orales"],
  ["C2|EXPRESSION_ORALE|TEF — Point de vue argumenté : la célébrité a-t-elle un sens ?", "tef-canada|Section B"],
  ["C2|EXPRESSION_ORALE|TCF — Expression d'un point de vue : a-t-on le droit de ne pas savoir ?", "tcf-canada|Tâche 3"],
  ["C2|EXPRESSION_ORALE|TEF — Point de vue argumenté : l'utopie est-elle utile ?", "tef-canada|Section B"],
  ["C2|EXPRESSION_ORALE|TCF — Expression d'un point de vue : faut-il se fier à l'intuition ?", "tcf-canada|Tâche 3"],
  ["C2|EXPRESSION_ORALE|TEF — Point de vue argumenté : la critique est-elle un art ?", "tef-canada|Section B"],
  ["C2|EXPRESSION_ORALE|DALF C2 — Exposé puis débat : la ville de demain", "dalf-c2|Compréhension et production orales"],
]);

export const NOT_DONE_REASON =
  "none: RR-495 (owner GREEN, 20 Dec 2026) set the 8 DALF orals to the official whole slot (60 min preparation, then 30 min with the examiners), labelled \"whole oral slot with the examiners (official)\".";

export const keyOf = (r: { level: string; skill: string; title: string }) => `${r.level}|${r.skill}|${r.title}`;

export function officialTask(ref: string, skill: string): { kind: "writing"; task: WritingTask } | { kind: "speaking"; task: SpeakingTask } {
  const [fmt, label] = ref.split("|");
  const f = formatByKey(fmt);
  if (!f) throw new Error(`unknown format ${fmt}`);
  const w = skill === "EXPRESSION_ECRITE" ? f.writing.tasks.find((x) => x.label === label) : undefined;
  if (w) return { kind: "writing", task: w };
  const s = skill === "EXPRESSION_ORALE" ? f.speaking.tasks.find((x) => x.label === label) : undefined;
  if (s) return { kind: "speaking", task: s };
  throw new Error(`unknown ${skill} task ${ref}`);
}

type Row = { level: string; skill: string; title: string; examFamily: string | null; prompt: string; payload: Record<string, unknown> };

/** The labels a payload must carry for its OWN targets: "practice" when they are not official, no label when they are. */
export function relabel(r: { examFamily: string | null; level: string; skill: string }, payload: Record<string, unknown>): Record<string, unknown> {
  const p = { ...payload };
  if (r.skill === "EXPRESSION_ECRITE") {
    if (writingTargetIsOfficial(r.examFamily, r.level, p.wordMin as number, p.wordMax as number | null)) delete p.targetKind;
    else p.targetKind = PRACTICE;
  }
  if (r.skill === "EXPRESSION_ORALE") {
    if (speakingTimingIsOfficial(r.examFamily, r.level, p.prepSeconds as number, p.speakSeconds as number)) delete p.timingKind;
    else p.timingKind = PRACTICE;
  }
  return p;
}

/** What one of the 79 rows must hold: its official target. Writing: min and max (max null when the exam sets a minimum only).
 *  Speaking: the official speaking time, and the official preparation when the source states one; when it states none (TEF),
 *  the row keeps its own preparation and stays labelled a practice timing. null = not one of the 79, or no official value. */
export function withOfficialTarget(r: Row): { prompt: string; payload: Record<string, unknown> } | null {
  const ref = OFFICIAL_TASK_OF.get(keyOf(r));
  if (!ref) return null;
  const t = officialTask(ref, r.skill);
  let p: Record<string, unknown> = { ...r.payload };
  if (t.kind === "writing") {
    if (r.skill !== "EXPRESSION_ECRITE") throw new Error(`${keyOf(r)}: a writing task for a ${r.skill} row`);
    p.wordMin = t.task.min;
    p.wordMax = t.task.max;
  } else {
    if (r.skill !== "EXPRESSION_ORALE") throw new Error(`${keyOf(r)}: a speaking task for a ${r.skill} row`);
    const tk = t.task;
    p.speakSeconds = tk.prepSeconds && !tk.prepBefore ? tk.totalSeconds - tk.prepSeconds : tk.totalSeconds;
    if (tk.prepSeconds !== null) p.prepSeconds = tk.prepSeconds; // null = not stated officially: the row keeps its own
  }
  p = relabel(r, p);
  const labelled = p.targetKind === PRACTICE || p.timingKind === PRACTICE;
  return { prompt: labelled ? labelPromptRange(r.prompt) : r.prompt, payload: p };
}

/** True when a speaking row's time is an official speaking time of this format while its preparation is not stated
 *  officially (TEF): the UI then says the speaking time is official and only the preparation is a practice target. */
export function officialSpeakUnstatedPrep(examId: string, speakSeconds: number | undefined, formatFor: (id: string) => { speaking: { tasks: SpeakingTask[] } } | null): boolean {
  const f = formatFor(examId);
  if (!f || typeof speakSeconds !== "number") return false;
  return f.speaking.tasks.some((t) => t.prepSeconds === null && t.totalSeconds === speakSeconds);
}

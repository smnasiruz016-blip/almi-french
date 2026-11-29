/**
 * RR-423 G4 · the eight Expression packs (TCF/TEF Expression écrite + orale, DELF A1–B2 production écrite + orale, DALF C1, DALF C2),
 * read from the content file's pack_markdown. The owner's rule: CC never rewrites content. This module only cuts each pack into
 * units (one per "# " heading under a "Partie"/"Épreuve" heading) and decides, per unit, which blocks are the TASK (shown before
 * the learner submits or reveals) and which are the MODEL (the whole unit, shown only after). Every block is the pack's own text.
 *
 * The markdown tokenizer is the one RR-420 proved on almi-goethe (copied, unchanged). Pure: no database, no network.
 */
import { CONTENT } from "./content";

export type Block =
  | { t: "h"; level: number; text: string }
  | { t: "p"; text: string }
  | { t: "quote"; blocks: Block[] }
  | { t: "list"; items: { depth: number; ordered: boolean; text: string }[] }
  | { t: "table"; head: string[]; rows: string[][] }
  | { t: "hr" };

const LIST = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
const cells = (l: string) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

export function tokenize(md: string): Block[] {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    if (/^---\s*$/.test(l)) { out.push({ t: "hr" }); i++; continue; }
    const h = /^(#{1,6})\s+(.*)$/.exec(l);
    if (h) { out.push({ t: "h", level: h[1].length, text: h[2].trim() }); i++; continue; }
    if (/^\s*>/.test(l)) {
      const inner: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) { inner.push(lines[i].replace(/^\s*>\s?/, "")); i++; }
      out.push({ t: "quote", blocks: tokenize(inner.join("\n")) });
      continue;
    }
    if (/^\s*\|/.test(l)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(cells(lines[i])); i++; }
      const body = rows.slice(1).filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c)));
      out.push({ t: "table", head: rows[0], rows: body });
      continue;
    }
    if (LIST.test(l)) {
      const items: { depth: number; ordered: boolean; text: string }[] = [];
      while (i < lines.length && lines[i].trim()) {
        const m = LIST.exec(lines[i]);
        if (m) items.push({ depth: Math.floor(m[1].replace(/\t/g, "  ").length / 2), ordered: /\d/.test(m[2]), text: m[3] });
        else if (items.length && /^\s+\S/.test(lines[i])) items[items.length - 1].text += " " + lines[i].trim();
        else break;
        i++;
      }
      out.push({ t: "list", items });
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\s*>|\s*\||---\s*$)/.test(lines[i]) && !(para.length && LIST.test(lines[i]))) { para.push(lines[i].trim()); i++; }
    out.push({ t: "p", text: para.join("\n") });
  }
  return out;
}

export type PackKind = "write" | "form" | "speak" | "recording";
export type PackUnit = {
  id: string; // stable, e.g. "tcf-canada-ee-t1-tache2", "delf-a1-formulaire-3", "dalf-c2-enregistrement-1"
  exam: string; // the content file's exam name ("TCF Canada" …)
  part: "ecrit" | "oral";
  kind: PackKind;
  section: string; // the pack's part heading ("Partie A — Expression écrite")
  title: string; // the unit's own heading
  task: Block[]; // shown before submit / reveal
  model: Block[]; // shown only after: the whole unit, every word as written
  /** a recording unit (DALF C2): the index of its SKRIPT block among the pack's recordings (1-based) */
  recording?: number;
};

const PART_HEAD = /^(Partie [A-D]|Épreuve) /;
/** a quote line that is the TASK (the situation, the question, the documents), not a model performance */
const TASK_LINE = /^\*\*(Situation|Question|Dossier|Sujet|Consigne|Documents?|Thème|Annonce|Rôle|Contexte|Présentation du sujet)[^*]*:\*\*/;
/** a quote line that is a MODEL performance: someone speaking */
const MODEL_LINE = /^\*\*(Candidat|Candidate|Examinat|Jury|Interlocut|Le candidat|La candidate)[^*]*:\*\*/;
/** a bold heading that opens a MODEL section of a speaking unit (everything under it is a performance or its notes) */
const MODEL_SECTION = /^\*\*(Introduction et plan|Développement|Entretien|Exposé|Débat|Performance modèle|Monologue|Notes)/;
/** a bold heading that opens a TASK part of a speaking unit ("Tâche 2 — Exercice en interaction", "Partie 3 — Dialogue simulé") */
const TASK_SECTION = /^\*\*(Tâche|Partie|Exercice) \d/;
const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** the task half of one quote: its task lines (and the lines that continue them), never a model line */
function taskOfQuote(q: Block & { t: "quote" }): Block | null {
  const kept: Block[] = [];
  let mode: "task" | "model" | "none" = "none";
  for (const b of q.blocks) {
    if (b.t !== "p") { if (mode === "task") kept.push(b); continue; }
    const lines: string[] = [];
    for (const l of b.text.split("\n")) {
      if (TASK_LINE.test(l)) mode = "task";
      else if (MODEL_LINE.test(l) || /^\*\*[^*]{1,40}:\*\*/.test(l)) mode = "model";
      if (mode === "task") lines.push(l);
    }
    if (lines.length) kept.push({ t: "p", text: lines.join("\n") });
  }
  return kept.length ? { t: "quote", blocks: kept } : null;
}

export function packUnits(examName: string, md: string = CONTENT.exams.find((e) => e.name === examName)!.pack_markdown): PackUnit[] {
  const all = tokenize(md);
  const segs: { head: string; blocks: Block[] }[] = [];
  for (const b of all) {
    if (b.t === "h" && b.level === 1) segs.push({ head: b.text, blocks: [] });
    else if (segs.length) segs[segs.length - 1].blocks.push(b);
  }
  const ex = slug(examName);
  const units: PackUnit[] = [];
  let section = "", part: "ecrit" | "oral" = "ecrit", rec = 0;
  let intro: Block[] = []; // the part's introduction (format, how it works, useful phrases): shown with every task of that part
  for (const s of segs) {
    const body = s.blocks.filter((b) => b.t !== "hr");
    if (PART_HEAD.test(s.head)) {
      section = s.head;
      intro = body;
      part = /orale|oral/i.test(s.head) ? "oral" : "ecrit";
      continue;
    }
    if (!section) continue;
    const model: Block[] = [{ t: "h", level: 2, text: s.head }, ...body];
    const id = `${ex}-${part === "ecrit" ? "ee" : "eo"}-${slug(s.head)}`;
    const skript = body.findIndex((b) => b.t === "p" && b.text.trim() === "**SKRIPT:**");
    if (skript >= 0) {
      // DALF C2: the recording is played (pre-rendered); its script is a model-side text, shown only after
      rec++;
      const task = [...intro, ...body.filter((b, i) => i < skript || (b.t === "p" && /^\*\*Question pour le point de vue/.test(b.text)))];
      units.push({ id, exam: examName, part, kind: "recording", section, title: s.head, task, model, recording: rec });
      continue;
    }
    const table = body.find((b) => b.t === "table") as (Block & { t: "table" }) | undefined;
    if (/^Formulaire /.test(s.head) && table) {
      const task: Block[] = [...intro, ...body.filter((b) => b.t === "quote")];
      task.push({ t: "table", head: table.head.slice(0, 1), rows: table.rows.map((r) => r.slice(0, 1)) });
      units.push({ id, exam: examName, part, kind: "form", section, title: s.head, task, model });
      continue;
    }
    if (part === "ecrit") {
      const cut = body.findIndex((b) => (b.t === "h" && /^modèle/i.test(b.text)) || (b.t === "p" && /^\*\*Notes/.test(b.text)));
      units.push({ id, exam: examName, part, kind: "write", section, title: s.head, task: [...intro, ...(cut < 0 ? body : body.slice(0, cut))], model });
      continue;
    }
    // speaking: task headings and task lines only; every performance and note stays on the model side
    const task: Block[] = [...intro];
    let inModel = false;
    for (const b of body) {
      if (b.t === "p" && TASK_SECTION.test(b.text)) { inModel = false; task.push({ t: "p", text: b.text.split("\n")[0].replace(/\s*\((extrait|extraits)\)\s*\*\*$/, "**") }); continue; }
      if (b.t === "p" && MODEL_SECTION.test(b.text)) { inModel = true; continue; }
      if (b.t === "h" && /^modèle/i.test(b.text)) { inModel = true; continue; }
      if (inModel) continue;
      if (b.t === "quote") { const q = taskOfQuote(b); if (q) task.push(q); continue; }
      if (b.t === "p" && /^\*\*[^*]{1,40}:\*\*/.test(b.text) && !TASK_LINE.test(b.text)) continue;
      task.push(b);
    }
    units.push({ id, exam: examName, part, kind: "speak", section, title: s.head, task, model });
  }
  return units;
}

export function allPackUnits(): PackUnit[] {
  return CONTENT.exams.flatMap((e) => packUnits(e.name));
}

/** the pack's preamble (format notes, the model levels, the trademark line): the blocks before the first heading */
export function packIntro(examName: string): Block[] {
  const all = tokenize(CONTENT.exams.find((e) => e.name === examName)!.pack_markdown);
  const at = all.findIndex((b) => b.t === "h" && b.level === 1);
  return (at < 0 ? all : all.slice(0, at)).filter((b) => b.t !== "hr");
}

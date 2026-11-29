/**
 * RR-423 G4 · the pack gate: a unit's TASK view holds no model performance, no model heading, no note, no answer column and no
 * recording script; every block of every pack is in some unit (nothing lost). Pure; returns the problems (empty = PASS).
 */
import { packUnits, tokenize, type Block, type PackUnit } from "./packs";
import { CONTENT } from "./content";

const MODEL_IN_TASK = /^\*\*(Candidat|Candidate|Examinat|Jury|Notes|Introduction et plan|Développement|Entretien \(|Exposé|Débat|Performance modèle|SKRIPT)/m;

function leaks(bs: Block[], u: PackUnit, recordingScripts: string[]): string[] {
  const out: string[] = [];
  for (const b of bs) {
    if (b.t === "h" && /^modèle/i.test(b.text)) out.push(`model heading "${b.text}"`);
    if (b.t === "p" && MODEL_IN_TASK.test(b.text)) out.push(`model text "${b.text.slice(0, 50)}"`);
    if (b.t === "quote") out.push(...leaks(b.blocks, u, recordingScripts));
    if (b.t === "table" && b.head.length > 1) out.push(`a table with its answer column (${b.head.join("|")})`);
    if (b.t === "table" && b.head.some((h) => /Réponse|modèle/i.test(h))) out.push(`an answer column ${b.head.join("|")}`);
    if ((b.t === "p") && recordingScripts.some((s) => s && b.text.includes(s))) out.push("a recording script");
  }
  return out;
}

export function packProblems(): { units: number; problems: string[] } {
  const problems: string[] = [];
  let units = 0;
  for (const e of CONTENT.exams) {
    const us = packUnits(e.name);
    units += us.length;
    // the first 60 characters of every recording line: none may be in a task view
    const scripts = tokenize(e.pack_markdown).flatMap((b) => (b.t === "quote" ? b.blocks : [])).flatMap((b) => (b.t === "p" ? b.text.split("\n") : [])).filter((l) => /^\*\*[A-ZÉÈ][A-ZÉÈ .'-]+ :\*\*/.test(l)).map((l) => l.slice(0, 60));
    for (const u of us) {
      problems.push(...leaks(u.task, u, scripts).map((l) => `${u.id}: task shows ${l}`));
      if (!u.model.length) problems.push(`${u.id}: no model view`);
      if (!u.task.length && u.kind !== "speak") problems.push(`${u.id}: a ${u.kind} unit with no task`);
    }
    const ids = us.map((u) => u.id);
    for (const d of ids.filter((x, i) => ids.indexOf(x) !== i)) problems.push(`${e.name}: duplicate unit id ${d}`);
    const all = tokenize(e.pack_markdown);
    const start = all.findIndex((b) => b.t === "h" && b.level === 1);
    const shown = new Set(us.flatMap((u) => [...u.model, ...u.task]).map((b) => JSON.stringify(b)));
    for (const b of all.slice(start)) {
      if (b.t === "hr" || b.t === "h") continue;
      if (!shown.has(JSON.stringify(b))) problems.push(`${e.name}: a pack block is in no unit: ${JSON.stringify(b).slice(0, 90)}`);
    }
  }
  return { units, problems };
}

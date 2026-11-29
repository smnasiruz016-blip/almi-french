/** RR-423 G5 · the DALF C2 pack's recordings: every "**SKRIPT:**" block (the quoted lines after it), in order, as a script with
 *  "LABEL : text" lines (the quote mark and the bold taken off, nothing else). Used by the render jobs and by the pack page. */
import { CONTENT } from "./content";
import { scriptFromPackQuote } from "./audio";

export function c2RecordingScripts(): string[] {
  const md = CONTENT.exams.find((e) => e.name === "DALF C2")!.pack_markdown.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (let i = 0; i < md.length; i++) {
    if (md[i].trim() !== "**SKRIPT:**") continue;
    let j = i + 1;
    while (j < md.length && !md[j].trim()) j++;
    const q: string[] = [];
    while (j < md.length && md[j].startsWith(">")) q.push(md[j++]);
    out.push(scriptFromPackQuote(q));
  }
  return out;
}

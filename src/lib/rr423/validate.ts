/**
 * RR-423 G2 · the shape gate. Every shipped test is a complete module in its official shape (items per part, from EXAMS), every
 * part in order, and every item has exactly one valid key and a "why". DELF B1 CE part 1 is Oui/Non (2 options). Pure: returns
 * the problems (empty = PASS).
 */
import { allTests, buildTest, EXAMS, type TestPayload } from "./content";

export function problemsOf(p: TestPayload): string[] {
  const out: string[] = [];
  const exam = EXAMS.find((e) => e.key === p.exam);
  const where = `${p.exam} T${p.test} ${p.module}`;
  if (!exam) return [`${where}: unknown exam`];
  const want = exam.shape[p.module];
  const got = p.teile.map((t) => t.items.length);
  if (got.join("/") !== want.join("/")) out.push(`${where}: shape ${got.join("/")} differs from the official ${want.join("/")}`);
  p.teile.forEach((t, i) => {
    if (t.n !== i + 1) out.push(`${where}: part ${t.n} is out of order (position ${i + 1})`);
    const ids = new Set<string>();
    for (const it of t.items) {
      const w = `${where} part ${t.n} ${it.id}`;
      if (ids.has(it.id)) out.push(`${w}: duplicate item id`);
      ids.add(it.id);
      if (!it.stem.trim()) out.push(`${w}: empty stem`);
      if (typeof it.why !== "string" || !it.why.trim()) out.push(`${w}: no why`);
      if (typeof it.answer !== "string" || !it.answer.trim()) { out.push(`${w}: no key`); continue; }
      if (it.text < -1 || it.text >= Math.max(1, t.texts.length)) out.push(`${w}: points at text ${it.text}, the part has ${t.texts.length}`);
      if (it.kind === "MC") {
        const opts = it.options ?? [];
        const oids = opts.map((o) => o.id);
        const need = p.exam === "delf-b1" && p.module === "ce" && t.n === 1 ? [2] : p.exam === "tcf-canada" || p.exam === "tef-canada" ? [4] : [3];
        if (!need.includes(opts.length)) out.push(`${w}: ${opts.length} options (this part needs ${need.join(" or ")})`);
        if (oids.join("") !== "abcd".slice(0, oids.length)) out.push(`${w}: option ids ${oids.join(",")} are not a, b, c…`);
        if (opts.some((o) => !o.text.trim())) out.push(`${w}: an empty option`);
        if (!oids.includes(it.answer)) out.push(`${w}: MC key "${it.answer}" is not exactly one of the options ${oids.join(",")}`);
      } else {
        if (!t.letters.length) out.push(`${w}: matching item, but the part has no letter list`);
        else if (!t.letters.includes(it.answer)) out.push(`${w}: matching key "${it.answer}" is not in the part's letters ${t.letters.join(",")}`);
      }
    }
    if (p.module === "co") for (const [xi, x] of t.texts.entries()) if (!x.body.trim()) out.push(`${where} part ${t.n} text ${xi}: empty script`);
  });
  return out;
}

export function allProblems(): { checked: number; items: number; problems: string[] } {
  const problems: string[] = [];
  let checked = 0, items = 0;
  for (const r of allTests()) {
    const p = buildTest(r.exam, r.module, r.test);
    checked++;
    items += p.teile.reduce((n, t) => n + t.items.length, 0);
    problems.push(...problemsOf(p));
  }
  return { checked, items, problems };
}

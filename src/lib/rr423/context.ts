/** RR-423 · the text a CO script's speakers are read from (part heading, instruction, people, title, script): ONE definition, used by
 *  the render jobs, the audio route and the owner's plan, so the three always compute the same clip. */
type TeilLike = { head: string; anweisung?: string; personen?: string };
type TextLike = { title: string; body: string };
export const testTextContext = (t: TeilLike, x: TextLike) => [t.head, t.anweisung ?? "", t.personen ?? "", x.title, x.body].join("\n");

"use server";

// RR-423 G4 · a pack task is submitted here (RR-450: an answer is required first — no empty "reveal"). Nothing is stored and no AI or paid service is called: only now
// does the server return the unit's model view. The model answers are not in the page before this call.

import { requireUser } from "@/lib/auth";
import { allPackUnits, type Block } from "@/lib/rr423/packs";
import { MIN_PACK_WORDS, packWords } from "@/lib/rr423/pack-answer";

export type PackResult = { ok: true; model: Block[] } | { ok: false; error: string };
const UNITS = new Map(allPackUnits().map((u) => [u.id, u]));

export async function revealPack(unitId: string, _prev: PackResult | null, form: FormData): Promise<PackResult> {
  await requireUser();
  const u = UNITS.get(unitId);
  if (!u) return { ok: false, error: "This task does not exist." };
  const answer = String(form.get("answer") ?? "");
  if (answer.length > 8000) return { ok: false, error: "That text is too long." };
  // RR-450: the model answers are shown only after the learner has answered — never to an empty form.
  if (packWords(answer) < MIN_PACK_WORDS) return { ok: false, error: `Write your answer first (at least ${MIN_PACK_WORDS} words), then submit to see the model answers.` };
  return { ok: true, model: u.model };
}

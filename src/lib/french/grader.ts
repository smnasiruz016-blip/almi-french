// AI grader for the productive skills (Expression écrite / Expression orale).
// Grades the candidate's FRENCH text (or Whisper transcript) against the official
// criteria FOR THE CHOSEN EXAM + LEVEL — we do NOT hardcode a fixed criteria
// count (it varies by exam/level). Returns an honest quality fraction (0–1, fed
// to the scoring bridge) plus qualitative feedback in English. Speaking is graded
// from the transcript only — never the accent. No fabricated official score.

import { z } from "zod";
import { getAnthropicClient, recordCost } from "@/lib/ai/anthropic-client";
import { MODELS } from "@/lib/ai/models";
import type { Exam } from "./exams";
import type { CefrLevel, FrenchSkill } from "@prisma/client";
import { SKILL_LABEL } from "./types";
import { OFFICIAL_CRITERIA, STRICTNESS } from "@/lib/rr483/rubric";

// Plain-typed schema (no min/max/enum constraints — Anthropic structured output
// rejects those; we validate ranges with Zod after parsing).
const gradeShape = z.object({
  fraction: z.number(), // 0..1 estimated quality on this exam+level's criteria
  level_estimate: z.string(), // e.g. "around B2"
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  summary: z.string(),
});
export type Grade = z.infer<typeof gradeShape> & { fraction: number };

const JSON_SCHEMA = {
  type: "object",
  properties: {
    fraction: { type: "number" },
    level_estimate: { type: "string" },
    strengths: { type: "array", items: { type: "string" } },
    improvements: { type: "array", items: { type: "string" } },
    summary: { type: "string" },
  },
  required: ["fraction", "level_estimate", "strengths", "improvements", "summary"],
} as const;

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

export async function gradeProductive(args: {
  exam: Exam;
  level: CefrLevel;
  skill: FrenchSkill; // EXPRESSION_ECRITE | EXPRESSION_ORALE
  taskPrompt: string;
  response: string; // French text or transcript
  userId: string | null;
}): Promise<Grade> {
  const { exam, level, skill, taskPrompt, response, userId } = args;
  const isSpeaking = skill === "EXPRESSION_ORALE";

  const system = [
    `You are an experienced examiner for ${exam.name} (${exam.body}).`,
    `Grade this ${SKILL_LABEL[skill]} response at CEFR ${level}, against the OFFICIAL ${exam.name} assessment criteria for this skill and level (do not assume a fixed number of criteria — use the real ones for this exam/level).`,
    isSpeaking
      ? "This is a transcript of spoken French. Judge language only (task achievement, coherence, range, accuracy). NEVER judge accent or pronunciation — they are not in the transcript."
      : "Judge task achievement, coherence/cohesion, lexical range, and grammatical accuracy as the official criteria define them for this exam and level.",
    // RR-483: the official criteria of the exam family, an estimated BAND, and strict calibration (src/lib/rr483/rubric.ts
    // also caps the result after this call, so it is never more generous than the evidence).
    OFFICIAL_CRITERIA[exam.family],
    exam.family === "DELF-DALF" ? "" : `${exam.name} places every candidate on one scale: estimate the CEFR band the response actually demonstrates, whatever the task level.`,
    STRICTNESS,
    "`fraction` is your estimate of how fully this meets the criteria, 0 to 1. Do NOT invent an official score. Write feedback in English.",
  ].join(" ");

  const user = [
    `TASK:\n${taskPrompt}`,
    `\nCANDIDATE RESPONSE (French):\n${response}`,
    `\nReturn JSON only.`,
  ].join("\n");

  const client = getAnthropicClient();
  const started = Date.now();
  let raw = "";
  let usage = { inputTokens: 0, outputTokens: 0 };
  try {
    const msg = await client.messages.create({
      model: MODELS.SONNET,
      max_tokens: 1024,
      system,
      messages: [{ role: "user", content: user }],
      tools: [
        {
          name: "report_grade",
          description: "Report the grade and feedback.",
          input_schema: JSON_SCHEMA as unknown as {
            type: "object";
            properties: Record<string, unknown>;
            required: string[];
          },
        },
      ],
      tool_choice: { type: "tool", name: "report_grade" },
    });
    usage = { inputTokens: msg.usage.input_tokens, outputTokens: msg.usage.output_tokens };
    const block = msg.content.find((b) => b.type === "tool_use");
    raw = block && block.type === "tool_use" ? JSON.stringify(block.input) : "";
    await recordCost({
      userId,
      feature: isSpeaking ? "expression_orale.grade" : "expression_ecrite.grade",
      model: MODELS.SONNET,
      usage,
      success: true,
    });
  } catch (err) {
    await recordCost({
      userId,
      feature: isSpeaking ? "expression_orale.grade" : "expression_ecrite.grade",
      model: MODELS.SONNET,
      usage,
      success: false,
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }

  const parsed = gradeShape.parse(JSON.parse(raw));
  return { ...parsed, fraction: clamp01(parsed.fraction), latencyMs: Date.now() - started } as Grade & {
    latencyMs: number;
  };
}

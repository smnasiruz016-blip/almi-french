// RR-423 G3 · submit a WHOLE test (one module: every part, every item). Scored deterministically from the server-side keys, one point
// per item; no AI, no paid call. The attempt is stored like every other attempt (SCORED, points earned / max), with a points
// estimate labelled "AlmiFrench practice estimate, not an official score". Only now does the learner get the review: their answer,
// the right answer and the why. Malformed input is refused (400) and nothing is stored.

import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isFrTest, TEST_TOPIC } from "@/lib/rr423/format";
import { reviewTest, scoreTest, SCORE_LABEL } from "@/lib/rr423/test";
import { EXAMS } from "@/lib/rr423/content";
import { mockScale } from "@/lib/rr483/scale";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<NextResponse> {
  const user = await requireUser();
  let body: { itemId?: unknown; response?: unknown; timeSpentSeconds?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (typeof body.itemId !== "string") return NextResponse.json({ error: "itemId is required" }, { status: 400 });

  const item = await prisma.frenchItem.findFirst({ where: { id: body.itemId, active: true, topicTag: TEST_TOPIC } });
  if (!item || !isFrTest(item.payload)) return NextResponse.json({ error: "Test not found" }, { status: 404 });
  const exam = EXAMS.find((e) => e.key === (item.payload as { exam: string }).exam);
  if (!exam) return NextResponse.json({ error: "Test not found" }, { status: 404 });

  let score;
  try {
    score = scoreTest(item.payload, body.response);
  } catch {
    return NextResponse.json({ error: "Malformed answers" }, { status: 400 });
  }
  const percent = score.pointsMax ? Math.round((score.pointsEarned / score.pointsMax) * 100) : 0;
  // RR-483: a 2026 mock section is also shown on the exam's official scale (TCF 100–699, TEF 0–699) with the estimated NCLC from
  // the IRCC tables, labelled an estimate. The RR-423 tests keep their points-only result.
  const p = item.payload as { mock?: string; module: "co" | "ce" };
  const scale = p.mock && (exam.key === "tcf-canada" || exam.key === "tef-canada") ? mockScale(exam.key, p.module, score.pointsEarned, score.pointsMax) : undefined;
  const estimate = { kind: scale ? "rr483-mock" : "rr423-points", points: score.pointsEarned, max: score.pointsMax, percent, label: SCORE_LABEL, ...(scale ? { scale } : {}) };
  const t = typeof body.timeSpentSeconds === "number" && Number.isFinite(body.timeSpentSeconds) && body.timeSpentSeconds >= 0 ? Math.round(body.timeSpentSeconds) : 0;

  const attempt = await prisma.frenchAttempt.create({
    data: {
      userId: user.id,
      itemId: item.id,
      level: item.level,
      skill: item.skill,
      taskType: item.taskType,
      examId: exam.examId,
      status: "SCORED",
      response: body.response as Prisma.InputJsonValue,
      pointsEarned: score.pointsEarned,
      pointsMax: score.pointsMax,
      scoreEstimate: estimate as unknown as Prisma.InputJsonValue,
      timeSpentSeconds: t,
      submittedAt: new Date(),
    },
  });

  return NextResponse.json({ attemptId: attempt.id, estimate, review: reviewTest(item.payload, body.response) });
}

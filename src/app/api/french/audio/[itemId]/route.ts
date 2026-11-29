// Compréhension-orale audio. RR-423 (G5): every clip is PRE-RENDERED with free Edge voices (fr-CA for TCF/TEF Canada, fr-FR for
// DELF/DALF and the shared items) and listen-checked offline; this route makes NO paid call and generates nothing. It finds the
// clip for the item's own script (for a whole test: ?teil=N&text=I) and redirects to the static file only when that clip passed
// its listen check; otherwise "Audio unavailable". The script itself (which would give the answers away) never reaches the client.
//
// RR-397: free part kept — listening is free practice; this route does no AI scoring.

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { clipFor, servedUrl } from "@/lib/rr423/clip-for-item";

export const runtime = "nodejs";

export async function GET(req: Request, ctx: { params: Promise<{ itemId: string }> }): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });
  }
  const { itemId } = await ctx.params;

  const item = await prisma.frenchItem.findFirst({
    where: { id: itemId, active: true, skill: "COMPREHENSION_ORALE" },
  });
  if (!item) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  const q = new URL(req.url).searchParams;
  const teil = q.has("teil") ? Number(q.get("teil")) : undefined;
  const text = q.has("text") ? Number(q.get("text")) : undefined;
  const url = servedUrl(clipFor(item, teil, text));
  if (!url) {
    return NextResponse.json({ ok: false, error: "Audio unavailable" }, { status: 404 });
  }
  return NextResponse.redirect(new URL(url, req.url), { status: 302, headers: { "Cache-Control": "private, no-store" } });
}

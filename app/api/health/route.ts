import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    return NextResponse.json(
      { ok: true, status: "ready", timestamp: new Date().toISOString() },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { ok: false, status: "waking" },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  }
}

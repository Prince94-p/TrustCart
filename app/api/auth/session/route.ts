import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { cleanupDemoDataForUser } from "@/lib/cleanup";

export async function GET() {
  const user = getSessionUser();
  return NextResponse.json({ user });
}

export async function DELETE() {
  const user = getSessionUser();
  if (user?.isDemo) {
    cleanupDemoDataForUser(user.id);
  }
  clearSessionCookie();
  return NextResponse.json({ ok: true });
}

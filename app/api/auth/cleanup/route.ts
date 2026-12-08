import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { cleanupDemoDataForUser } from "@/lib/cleanup";

export async function POST() {
  const user = getSessionUser();
  if (user?.isDemo) {
    cleanupDemoDataForUser(user.id);
  }
  return NextResponse.json({ ok: true });
}

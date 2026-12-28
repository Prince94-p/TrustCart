import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = (await req.json()) as { token?: string };
    const token = body.token?.trim();
    if (!token) {
      return NextResponse.json({ error: "Verification token is required" }, { status: 400 });
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const db = getDb();
    const row = db
      .prepare("SELECT id, user_id, expires_at, verified_at FROM email_verification_tokens WHERE token_hash = ?")
      .get(tokenHash) as
      | { id: string; user_id: string; expires_at: string; verified_at: string | null }
      | undefined;

    if (!row || new Date(row.expires_at).getTime() < Date.now()) {
      return NextResponse.json({ error: "Verification token is invalid or expired" }, { status: 400 });
    }

    if (!row.verified_at) {
      const now = new Date().toISOString();
      db.transaction(() => {
        db.prepare("UPDATE users SET email_verified = 1 WHERE id = ?").run(row.user_id);
        db.prepare("UPDATE email_verification_tokens SET verified_at = ? WHERE id = ?").run(now, row.id);
      })();
    }

    return NextResponse.json({ ok: true, message: "Email verified successfully." });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Email verification failed" },
      { status: 500 }
    );
  }
}

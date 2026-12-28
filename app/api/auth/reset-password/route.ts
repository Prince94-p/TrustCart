import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getDb } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { checkRateLimit } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  try {
    const rl = checkRateLimit(req, "auth-reset-pw", 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Try again in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    await ensureSeeded();
    const body = (await req.json()) as { token?: string; password?: string };
    const token = body.token?.trim();
    const password = body.password || "";

    if (!token || password.length < 8) {
      return NextResponse.json(
        { error: "Valid reset token and a password of at least 8 characters are required" },
        { status: 400 }
      );
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const db = getDb();
    const row = db
      .prepare("SELECT id, user_id, expires_at, used_at FROM password_reset_tokens WHERE token_hash = ?")
      .get(tokenHash) as
      | { id: string; user_id: string; expires_at: string; used_at: string | null }
      | undefined;

    if (!row || row.used_at || new Date(row.expires_at).getTime() < Date.now()) {
      return NextResponse.json({ error: "Reset token is invalid or expired" }, { status: 400 });
    }

    const now = new Date().toISOString();
    const pwHash = hashPassword(password);

    db.transaction(() => {
      db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(pwHash, row.user_id);
      db.prepare("UPDATE password_reset_tokens SET used_at = ? WHERE id = ?").run(now, row.id);
    })();

    return NextResponse.json({ ok: true, message: "Password updated successfully. You can now sign in." });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to reset password" },
      { status: 500 }
    );
  }
}

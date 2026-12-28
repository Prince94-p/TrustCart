import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  try {
    const rl = checkRateLimit(req, "auth-forgot-pw", 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Try again in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    await ensureSeeded();
    const body = (await req.json()) as { email?: string };
    const email = body.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Email address is required" }, { status: 400 });
    }

    const db = getDb();
    const user = db
      .prepare("SELECT id FROM users WHERE LOWER(email) = LOWER(?)")
      .get(email) as { id: string } | undefined;

    if (!user) {
      return NextResponse.json({
        ok: true,
        message: "If an account exists for that email, a password reset link has been generated.",
      });
    }

    const rawToken = crypto.randomBytes(24).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    db.prepare(
      "INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)"
    ).run(`prt-${crypto.randomUUID().slice(0, 8)}`, user.id, tokenHash, expiresAt, now);

    return NextResponse.json({
      ok: true,
      message: "Password reset token generated. No external SMTP server is configured in this demo environment.",
      demoResetPath: `/reset-password?token=${rawToken}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process password reset request" },
      { status: 500 }
    );
  }
}

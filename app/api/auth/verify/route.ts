import { NextRequest, NextResponse } from "next/server";
import { SiweMessage } from "siwe";
import { getDb, ensureSeeded } from "@/lib/db";
import { isAdminWallet, setSessionCookie, upsertWalletUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";
import { UserRole } from "@/lib/types";

const SIWE_NONCE_TTL_MS = 10 * 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    const rl = checkRateLimit(req, "auth-siwe", 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many authentication attempts. Try again in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    await ensureSeeded();
    const body = (await req.json()) as {
      message?: string;
      signature?: string;
      role?: UserRole;
    };

    if (!body.message || !body.signature) {
      return NextResponse.json({ error: "SIWE message and signature are required" }, { status: 400 });
    }

    const siweMessage = new SiweMessage(body.message);
    const db = getDb();
    const nonceRow = db
      .prepare("SELECT nonce, created_at FROM siwe_nonces WHERE nonce = ?")
      .get(siweMessage.nonce) as { nonce: string; created_at: number } | undefined;

    if (!nonceRow || Date.now() - nonceRow.created_at > SIWE_NONCE_TTL_MS) {
      if (nonceRow) {
        db.prepare("DELETE FROM siwe_nonces WHERE nonce = ?").run(siweMessage.nonce);
      }
      return NextResponse.json({ error: "Invalid or expired SIWE nonce" }, { status: 401 });
    }

    const result = await siweMessage.verify({
      signature: body.signature,
      nonce: siweMessage.nonce,
    });

    if (!result.success) {
      return NextResponse.json({ error: "SIWE signature verification failed" }, { status: 401 });
    }

    // Consume nonce after verification
    db.prepare("DELETE FROM siwe_nonces WHERE nonce = ?").run(siweMessage.nonce);

    const requestedRole: UserRole =
      body.role === "seller" ? "seller" : body.role === "admin" && isAdminWallet(siweMessage.address) ? "admin" : "buyer";

    const user = await upsertWalletUser({
      walletAddress: siweMessage.address,
      role: requestedRole,
      isDemo: false,
    });

    setSessionCookie(user);
    return NextResponse.json({ user });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "SIWE verification error" },
      { status: 400 }
    );
  }
}

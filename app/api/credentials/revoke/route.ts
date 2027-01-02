import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getCredentialByIdSync, getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required to revoke credentials" }, { status: 401 });
    }
    if (session.role === "buyer") {
      return NextResponse.json(
        { error: "Only sellers or admins can revoke credentials" },
        { status: 403 }
      );
    }

    const body = (await req.json()) as { credentialId?: string; reason?: string; txHash?: string };
    if (!body.credentialId?.trim()) {
      return NextResponse.json({ error: "credentialId is required" }, { status: 400 });
    }

    const db = getDb();
    const cred = getCredentialByIdSync(db, body.credentialId.trim());
    if (!cred) {
      return NextResponse.json({ error: "Credential not found" }, { status: 404 });
    }

    if (
      session.role !== "admin" &&
      cred.holderDid.toLowerCase() !== session.did.toLowerCase()
    ) {
      return NextResponse.json(
        { error: "Forbidden: you can only revoke your own credentials" },
        { status: 403 }
      );
    }

    const now = new Date().toISOString();
    const reason = body.reason?.trim() || "Revoked by issuer/admin authority";

    db.prepare(
      `INSERT OR REPLACE INTO credential_revocations (credential_id, revoked_by, reason, revoked_at, tx_hash)
       VALUES (?, ?, ?, ?, ?)`
    ).run(cred.id, session.did, reason, now, body.txHash || null);

    db.prepare(
      "INSERT INTO admin_activity (id, actor_wallet, action, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(
      `act-${crypto.randomUUID().slice(0, 8)}`,
      session.walletAddress,
      "CREDENTIAL_REVOKED",
      cred.id,
      reason,
      now
    );

    return NextResponse.json({ ok: true, credentialId: cred.id, revokedAt: now, reason });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Revocation failed" },
      { status: 500 }
    );
  }
}

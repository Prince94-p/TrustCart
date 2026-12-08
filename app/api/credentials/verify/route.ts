import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getCredentialByIdSync, getDb, getOrCreateIssuerKey } from "@/lib/db";
import { verifyW3CJwtVc } from "@/lib/vc";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = (await req.json()) as { credentialId?: string; jwt?: string };
    const db = getDb();
    const keyMaterial = await getOrCreateIssuerKey();

    let jwt = body.jwt?.trim() || "";
    let isRevokedInDb = false;
    let credentialId = body.credentialId?.trim() || "";

    if (credentialId) {
      const cred = getCredentialByIdSync(db, credentialId);
      if (!cred) {
        return NextResponse.json({ error: "Credential not found" }, { status: 404 });
      }
      jwt = cred.jwt;
      isRevokedInDb = cred.revoked;
    }

    if (!jwt) {
      return NextResponse.json({ error: "credentialId or jwt is required" }, { status: 400 });
    }

    const result = await verifyW3CJwtVc({
      jwt,
      publicJwk: keyMaterial.publicJwk,
      isRevokedInDb,
    });

    return NextResponse.json({
      credentialId: credentialId || null,
      ...result,
      publicJwkKid: keyMaterial.kid,
      verifiedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Verification failed" },
      { status: 500 }
    );
  }
}

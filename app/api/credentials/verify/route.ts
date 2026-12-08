import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getCredentialByIdSync, getDb, getOrCreateIssuerKey } from "@/lib/db";
import { verifyW3CJwtVc } from "@/lib/vc";
import { readOnChainCredentialStatus } from "@/lib/contracts";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = (await req.json()) as { credentialId?: string; jwt?: string };
    const db = getDb();
    const keyMaterial = await getOrCreateIssuerKey();

    let jwt = body.jwt?.trim() || "";
    let isRevokedInDb = false;
    let onChainTxHash: string | null = null;
    const credentialId = body.credentialId?.trim() || "";

    if (credentialId) {
      const cred = getCredentialByIdSync(db, credentialId);
      if (!cred) {
        return NextResponse.json({ error: "Credential not found" }, { status: 404 });
      }
      jwt = cred.jwt;
      isRevokedInDb = cred.revoked;
      onChainTxHash = cred.onChainTxHash;
    }

    if (!jwt) {
      return NextResponse.json({ error: "credentialId or jwt is required" }, { status: 400 });
    }

    const onChain = credentialId ? await readOnChainCredentialStatus(credentialId) : null;
    const effectiveRevoked = isRevokedInDb || Boolean(onChain?.recorded && onChain.revoked);

    const result = await verifyW3CJwtVc({
      jwt,
      publicJwk: keyMaterial.publicJwk,
      isRevokedInDb: effectiveRevoked,
    });

    return NextResponse.json({
      credentialId: credentialId || null,
      ...result,
      onChain: onChain
        ? {
            ...onChain,
            txHash: onChainTxHash,
          }
        : null,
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

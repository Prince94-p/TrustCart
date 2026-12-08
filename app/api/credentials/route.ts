import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getAllCredentials, getDb, getOrCreateIssuerKey } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { signW3CJwtVc, toDidPkh } from "@/lib/vc";

export async function GET() {
  try {
    const credentials = await getAllCredentials();
    return NextResponse.json({ credentials });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load credentials" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = (await req.json()) as {
      credentialType?: "SellerCredential" | "ProductCredential";
      name?: string;
      holderWallet?: string;
      subjectId?: string;
      claims?: string[];
      expiresInDays?: number;
      isDemo?: boolean;
    };

    const claims = (body.claims || []).map((c) => c.trim()).filter(Boolean);
    if (!claims.length || !body.name?.trim()) {
      return NextResponse.json({ error: "Credential name and at least one claim are required" }, { status: 400 });
    }

    const keyMaterial = await getOrCreateIssuerKey();
    const issuerWallet = "0x99F1A2B3C4D5E6F708192A3B4C5D6E7F8091A2B3";
    const issuerDid = toDidPkh(issuerWallet, 80002);
    const holderDid = body.holderWallet?.trim()
      ? toDidPkh(body.holderWallet.trim(), 80002)
      : session.did;

    const id = `VC-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const credentialType = body.credentialType === "SellerCredential" ? "SellerCredential" : "ProductCredential";
    const expiresInDays = Number(body.expiresInDays) || 365;

    const signed = await signW3CJwtVc({
      id,
      credentialType,
      issuerDid,
      issuerName: "TrustCart Registry Authority (Demo)",
      holderDid,
      subjectId: body.subjectId?.trim() || holderDid,
      claims,
      expiresInDays,
      keyMaterial,
    });

    const db = getDb();
    db.prepare(
      `INSERT INTO credentials
       (id, credential_type, name, issuer_did, issuer_name, holder_did, subject_id, claims_json, issued_at, expires_at, jwt, vc_json, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      credentialType,
      body.name.trim(),
      issuerDid,
      "TrustCart Registry Authority (Demo)",
      holderDid,
      body.subjectId?.trim() || holderDid,
      JSON.stringify(claims),
      signed.issuedAt,
      signed.expiresAt,
      signed.jwt,
      JSON.stringify(signed.vcJson),
      body.isDemo === false ? 0 : 1
    );

    return NextResponse.json({ id, jwt: signed.jwt, vcJson: signed.vcJson }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to issue credential" },
      { status: 500 }
    );
  }
}

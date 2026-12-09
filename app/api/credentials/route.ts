import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getAllCredentials, getCredentialByIdSync, getDb, getOrCreateIssuerKey } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { signW3CJwtVc, toDidPkh } from "@/lib/vc";

export const dynamic = "force-dynamic";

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
      issuerId?: string;
      issuerDid?: string;
      claims?: string[];
      expiresInDays?: number;
      isDemo?: boolean;
      onChainTxHash?: string;
    };

    const claims = (body.claims || []).map((c) => c.trim()).filter(Boolean);
    if (!claims.length || !body.name?.trim()) {
      return NextResponse.json({ error: "Credential name and at least one claim are required" }, { status: 400 });
    }

    const db = getDb();

    // Resolve issuer from credential_issuers (explicit or active default fallback)
    let issuerRow: { id: string; name: string; issuer_did: string; wallet_address: string } | undefined;
    if (body.issuerId?.trim() || body.issuerDid?.trim()) {
      issuerRow = db
        .prepare(
          "SELECT id, name, issuer_did, wallet_address FROM credential_issuers WHERE (id = ? OR issuer_did = ?) AND active = 1"
        )
        .get(body.issuerId?.trim() || "", body.issuerDid?.trim() || "") as typeof issuerRow;
      if (!issuerRow) {
        return NextResponse.json(
          { error: "Referenced credential issuer not found or inactive in credential_issuers" },
          { status: 400 }
        );
      }
    } else {
      issuerRow = db
        .prepare(
          "SELECT id, name, issuer_did, wallet_address FROM credential_issuers WHERE active = 1 ORDER BY created_at ASC LIMIT 1"
        )
        .get() as typeof issuerRow;
      if (!issuerRow) {
        return NextResponse.json(
          { error: "No active credential issuer found in credential_issuers" },
          { status: 400 }
        );
      }
    }

    const holderDid = body.holderWallet?.trim()
      ? toDidPkh(body.holderWallet.trim(), 80002)
      : session.did;

    const credentialType = body.credentialType === "SellerCredential" ? "SellerCredential" : "ProductCredential";
    const resolvedSubjectId = body.subjectId?.trim() || holderDid;

    // Validate subject_id when referencing a product or seller profile
    if (body.subjectId?.trim() && body.subjectId.trim() !== holderDid) {
      const productExists = db.prepare("SELECT id FROM products WHERE id = ?").get(resolvedSubjectId);
      const sellerExists = db.prepare("SELECT id FROM seller_profiles WHERE id = ?").get(resolvedSubjectId);
      if (!productExists && !sellerExists) {
        return NextResponse.json(
          {
            error: `Referenced subjectId '${resolvedSubjectId}' does not match any product or seller_profile`,
          },
          { status: 400 }
        );
      }
    }

    const keyMaterial = await getOrCreateIssuerKey();
    const id = `VC-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const expiresInDays = Number(body.expiresInDays) || 365;

    const signed = await signW3CJwtVc({
      id,
      credentialType,
      issuerDid: issuerRow.issuer_did,
      issuerName: issuerRow.name,
      holderDid,
      subjectId: resolvedSubjectId,
      claims,
      expiresInDays,
      keyMaterial,
    });

    const now = new Date().toISOString();
    const issueCredTx = db.transaction(() => {
      db.prepare(
        `INSERT INTO credentials
         (id, credential_type, name, issuer_did, issuer_name, holder_did, subject_id, claims_json, issued_at, expires_at, jwt, vc_json, is_demo, on_chain_tx_hash)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        credentialType,
        body.name!.trim(),
        issuerRow!.issuer_did,
        issuerRow!.name,
        holderDid,
        resolvedSubjectId,
        JSON.stringify(claims),
        signed.issuedAt,
        signed.expiresAt,
        signed.jwt,
        JSON.stringify(signed.vcJson),
        body.isDemo === false ? 0 : 1,
        body.onChainTxHash?.trim() || null
      );

      db.prepare(
        `INSERT INTO admin_activity (id, actor_wallet, action, target_id, details, created_at)
         VALUES (?, ?, 'CREDENTIAL_ISSUED', ?, ?, ?)`
      ).run(
        `act-${crypto.randomUUID().slice(0, 8)}`,
        session.walletAddress,
        id,
        `Issued ${credentialType} '${body.name!.trim()}' for ${resolvedSubjectId}`,
        now
      );
    });

    issueCredTx();

    return NextResponse.json(
      {
        id,
        holderDid,
        expiresAt: signed.expiresAt,
        jwt: signed.jwt,
        vcJson: signed.vcJson,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to issue credential" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const body = (await req.json()) as { credentialId?: string; onChainTxHash?: string };
    if (!body.credentialId?.trim() || !body.onChainTxHash?.trim()) {
      return NextResponse.json(
        { error: "credentialId and onChainTxHash are required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = getCredentialByIdSync(db, body.credentialId.trim());
    if (!existing) {
      return NextResponse.json({ error: "Credential not found" }, { status: 404 });
    }

    const txHash = body.onChainTxHash.trim();
    const now = new Date().toISOString();
    db.prepare("UPDATE credentials SET on_chain_tx_hash = ?, is_demo = 0 WHERE id = ?").run(
      txHash,
      existing.id
    );
    db.prepare(
      "INSERT INTO admin_activity (id, actor_wallet, action, target_id, details, created_at) VALUES (?, ?, 'CREDENTIAL_ANCHORED', ?, ?, ?)"
    ).run(
      `act-${crypto.randomUUID().slice(0, 8)}`,
      session.walletAddress,
      existing.id,
      `Anchored ${existing.id} on Polygon Amoy (${txHash})`,
      now
    );

    return NextResponse.json({ ok: true, id: existing.id, onChainTxHash: txHash });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update credential" },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { ensureSeeded, getAllCredentials, getOrCreateIssuerKey } from "@/lib/db";
import { verifyW3CJwtVc } from "@/lib/vc";
import { readOnChainCredentialStatus } from "@/lib/contracts";
import { checkRateLimit } from "@/lib/rateLimit";
import { ClaimVerificationState } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const rl = checkRateLimit(req, "ai-verify-claims", 8, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `AI verification rate limit reached. Please retry in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    await ensureSeeded();
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "AI service unavailable: GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to .env.local to enable Gemini claim extraction and matching.",
          code: "GEMINI_UNAVAILABLE",
        },
        { status: 503 }
      );
    }

    const body = (await req.json()) as {
      product?: string;
      description?: string;
      claims?: string[];
      credentialIds?: string[];
    };

    if (!body.product?.trim() || body.product.length > 200) {
      return NextResponse.json({ error: "Valid product name (max 200 chars) is required" }, { status: 400 });
    }
    if (body.description && body.description.length > 3000) {
      return NextResponse.json({ error: "Description exceeds maximum length" }, { status: 400 });
    }

    const allCreds = await getAllCredentials();
    const keyMaterial = await getOrCreateIssuerKey();
    const selectedCreds = allCreds.filter((c) => (body.credentialIds || []).includes(c.id));

    // Cryptographically verify each attached credential before passing context to Gemini
    const verifiedCredentials = await Promise.all(
      selectedCreds.map(async (c) => {
        const onChain = await readOnChainCredentialStatus(c.id);
        const check = await verifyW3CJwtVc({
          jwt: c.jwt,
          publicJwk: keyMaterial.publicJwk,
          isRevokedInDb: c.revoked || Boolean(onChain.recorded && onChain.revoked),
        });
        return {
          id: c.id,
          name: c.name,
          issuer: c.issuerName,
          claims: c.claims,
          signatureValid: check.signatureValid,
          expired: check.expired,
          revoked: check.revoked,
          cryptographicallyValid: check.valid,
        };
      })
    );

    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

    const prompt = `You are TrustCart's AI Claim Verification Engine.
Important rule: You MUST NOT declare legal authenticity on your own. You only extract product claims from the listing and match them against the cryptographically checked credentials provided below.
For each claim:
- If a cryptographicallyValid=true credential supports the claim, status is "verified".
- If a matching credential has revoked=true, status is "revoked".
- If a matching credential has expired=true, status is "expired".
- If a credential is attached that contradicts or covers an unrelated subject for the claim, status is "mismatch".
- Otherwise, status is "unverified" (never mark unsupported claims as verified).

Product: ${body.product}
Description: ${body.description || ""}
Explicit Claims: ${(body.claims || []).join(", ") || "None provided — extract from description"}
Attached Credentials (Cryptographically Checked):
${JSON.stringify(verifiedCredentials, null, 2)}

Return ONLY valid JSON matching this schema:
{
  "product": string,
  "overallRisk": "low" | "medium" | "high",
  "summary": string,
  "claims": [
    {
      "claim": string,
      "status": "verified" | "unverified" | "mismatch" | "expired" | "revoked",
      "credentialId": string | null,
      "reason": string
    }
  ]
}`;

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = response.text;
    if (!text) {
      return NextResponse.json(
        { error: "Gemini returned an empty response", code: "GEMINI_EMPTY" },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(text) as {
      product: string;
      overallRisk: "low" | "medium" | "high";
      summary: string;
      claims: {
        claim: string;
        status: ClaimVerificationState;
        credentialId: string | null;
        reason: string;
      }[];
    };

    // Enforce safety invariant: never allow AI to mark a claim verified if no valid attached credential exists
    const validCredIds = new Set(
      verifiedCredentials.filter((c) => c.cryptographicallyValid).map((c) => c.id)
    );
    const sanitizedClaims = (parsed.claims || []).map((c) => {
      if (c.status === "verified" && (!c.credentialId || !validCredIds.has(c.credentialId))) {
        return {
          ...c,
          status: "unverified" as ClaimVerificationState,
          credentialId: null,
          reason: "No valid, unrevoked, unexpired credential backs this claim.",
        };
      }
      return c;
    });

    return NextResponse.json({
      engine: `Google Gemini (${model}) + ES256 VC Check`,
      product: parsed.product || body.product,
      overallRisk: parsed.overallRisk || "medium",
      summary: parsed.summary || "AI claim extraction and credential matching completed.",
      claims: sanitizedClaims,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Gemini AI verification failed",
        code: "GEMINI_ERROR",
      },
      { status: 502 }
    );
  }
}

import { SignJWT, jwtVerify, generateKeyPair, exportJWK, importJWK, type JWK } from "jose";

export function toDidPkh(walletAddress: string, chainId = 80002): string {
  return `did:pkh:eip155:${chainId}:${walletAddress}`;
}

export interface IssuerKeyMaterial {
  privateJwk: JWK;
  publicJwk: JWK;
  kid: string;
}

export async function createIssuerKeyMaterial(): Promise<IssuerKeyMaterial> {
  const { publicKey, privateKey } = await generateKeyPair("ES256", { extractable: true });
  const privateJwk = await exportJWK(privateKey);
  const publicJwk = await exportJWK(publicKey);
  const kid = "trustcart-issuer-es256-v1";
  privateJwk.kid = kid;
  publicJwk.kid = kid;
  return { privateJwk, publicJwk, kid };
}

export async function signW3CJwtVc(params: {
  id: string;
  credentialType: "SellerCredential" | "ProductCredential";
  issuerDid: string;
  issuerName: string;
  holderDid: string;
  subjectId: string;
  claims: string[];
  expiresInDays: number;
  keyMaterial: IssuerKeyMaterial;
}): Promise<{ jwt: string; vcJson: Record<string, unknown>; issuedAt: string; expiresAt: string }> {
  const now = new Date();
  const expDate = new Date(now.getTime() + params.expiresInDays * 86400_000);
  const issuedAt = now.toISOString();
  const expiresAt = expDate.toISOString();

  const vcPayload = {
    "@context": ["https://www.w3.org/ns/credentials/v2"],
    id: `urn:uuid:${params.id}`,
    type: ["VerifiableCredential", params.credentialType],
    issuer: {
      id: params.issuerDid,
      name: params.issuerName,
    },
    validFrom: issuedAt,
    validUntil: expiresAt,
    credentialSubject: {
      id: params.holderDid,
      subjectId: params.subjectId,
      claims: params.claims,
    },
  };

  const privateKey = await importJWK(params.keyMaterial.privateJwk, "ES256");

  const jwt = await new SignJWT({
    vc: vcPayload,
  })
    .setProtectedHeader({ alg: "ES256", typ: "vc+jwt", kid: params.keyMaterial.kid })
    .setIssuer(params.issuerDid)
    .setSubject(params.holderDid)
    .setJti(params.id)
    .setIssuedAt(Math.floor(now.getTime() / 1000))
    .setExpirationTime(Math.floor(expDate.getTime() / 1000))
    .sign(privateKey);

  return {
    jwt,
    vcJson: {
      ...vcPayload,
      proof: {
        type: "JwtProof2020",
        cryptosuite: "ES256",
        jws: jwt,
      },
    },
    issuedAt,
    expiresAt,
  };
}

export async function verifyW3CJwtVc(params: {
  jwt: string;
  publicJwk: JWK;
  isRevokedInDb: boolean;
}): Promise<{
  signatureValid: boolean;
  expired: boolean;
  revoked: boolean;
  valid: boolean;
  issuer?: string;
  subject?: string;
  claims?: string[];
  error?: string;
}> {
  try {
    const publicKey = await importJWK(params.publicJwk, "ES256");
    const { payload } = await jwtVerify(params.jwt, publicKey, {
      algorithms: ["ES256"],
    });
    const vc = payload.vc as
      | {
          validUntil?: string;
          credentialSubject?: { claims?: string[] };
        }
      | undefined;

    const expired = vc?.validUntil ? new Date(vc.validUntil).getTime() < Date.now() : false;
    const revoked = params.isRevokedInDb;
    return {
      signatureValid: true,
      expired,
      revoked,
      valid: !expired && !revoked,
      issuer: payload.iss,
      subject: payload.sub,
      claims: vc?.credentialSubject?.claims ?? [],
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid JWT-VC signature";
    const expired = message.toLowerCase().includes("exp");
    return {
      signatureValid: !expired ? false : true,
      expired,
      revoked: params.isRevokedInDb,
      valid: false,
      error: message,
    };
  }
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CredentialRecord } from "@/lib/types";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { toast } from "sonner";
import { ArrowLeft, Ban, Copy, ShieldCheck } from "lucide-react";

export default function IssuerCredentialDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [cred, setCred] = useState<CredentialRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [reason, setReason] = useState("Revoked by issuing authority");
  const [verifyResult, setVerifyResult] = useState<{
    valid: boolean;
    signatureValid: boolean;
    revoked: boolean;
    expired: boolean;
  } | null>(null);

  const loadCred = () => {
    fetchJsonWithWakeup<{ credentials?: CredentialRecord[] }>("/api/credentials")
      .then((d) => {
        const found = (d.credentials || []).find((c) => c.id === id) || null;
        setCred(found);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCred();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleVerify = async () => {
    if (!cred) return;
    const res = await fetch("/api/credentials/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credentialId: cred.id }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Verification failed");
      return;
    }
    setVerifyResult(data);
    toast[data.valid ? "success" : "error"](
      data.valid ? "Credential signature valid and active" : "Credential failed verification"
    );
  };

  const handleRevoke = async () => {
    if (!cred) return;
    const res = await fetch("/api/credentials/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credentialId: cred.id, reason }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Revocation failed");
      return;
    }
    toast.success("Credential revoked");
    loadCred();
  };

  if (loading) return <div className="max-w-4xl mx-auto py-8 card h-48 animate-pulse bg-neutral-100" />;
  if (!cred) {
    return (
      <div className="max-w-xl mx-auto py-10 card p-8 text-center space-y-3">
        <h1 className="text-xl font-bold text-neutral-900">Credential not found</h1>
        <Link href="/issuer/credentials" className="btn btn-primary">Back to Credentials</Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-6 space-y-6">
      <Link href="/issuer/credentials" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={15} /> Back to Credentials
      </Link>

      <div className="card p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-bold text-neutral-400">{cred.id} · {cred.credentialType}</p>
            <h1 className="text-2xl font-extrabold text-neutral-900 mt-1">{cred.name}</h1>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${cred.revoked ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
            {cred.revoked ? "Revoked" : "Active"}
          </span>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 text-xs bg-neutral-50 rounded-2xl p-4 border border-neutral-200">
          <div><p className="text-neutral-400 font-semibold">Issuer</p><p className="font-semibold text-neutral-900 mt-0.5">{cred.issuerName}</p></div>
          <div><p className="text-neutral-400 font-semibold">Holder DID</p><p className="font-mono text-neutral-700 mt-0.5 break-all">{cred.holderDid}</p></div>
          <div><p className="text-neutral-400 font-semibold">Issued At</p><p className="text-neutral-800 mt-0.5">{new Date(cred.issuedAt).toLocaleString()}</p></div>
          <div><p className="text-neutral-400 font-semibold">Expires At</p><p className="text-neutral-800 mt-0.5">{new Date(cred.expiresAt).toLocaleString()}</p></div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={handleVerify} className="btn btn-primary bg-blue-600 hover:bg-blue-700 text-xs">
            <ShieldCheck size={14} /> Verify ES256 Signature
          </button>
          {!cred.revoked && (
            <div className="flex flex-wrap items-center gap-2">
              <input className="field !w-60 !py-2 text-xs" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Revocation reason" />
              <button type="button" onClick={handleRevoke} className="btn btn-secondary text-xs text-red-600 border-red-200 hover:bg-red-50">
                <Ban size={14} /> Revoke Credential
              </button>
            </div>
          )}
        </div>

        {verifyResult && (
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-xs space-y-1">
            <p>ES256 Signature: <b>{verifyResult.signatureValid ? "Valid" : "Invalid"}</b></p>
            <p>Revoked: <b>{verifyResult.revoked ? "Yes" : "No"}</b> · Expired: <b>{verifyResult.expired ? "Yes" : "No"}</b></p>
          </div>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(JSON.stringify(cred.vcJson, null, 2));
              toast.success("VC JSON copied");
            }}
            className="absolute right-2 top-2 btn btn-secondary !p-1.5 text-xs"
            aria-label="Copy JSON"
          >
            <Copy size={13} />
          </button>
          <pre className="rounded-2xl bg-neutral-950 text-emerald-300 p-4 pt-10 text-[11px] overflow-auto max-h-72">
            {JSON.stringify(cred.vcJson, null, 2)}
          </pre>
        </div>
      </div>
    </div>
  );
}

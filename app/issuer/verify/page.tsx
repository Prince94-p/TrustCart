"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Loader2, ShieldCheck } from "lucide-react";

export default function IssuerVerifyPage() {
  const [credentialId, setCredentialId] = useState("VC-2026-HONEY-ORG");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/credentials/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credentialId: credentialId.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");
      setResult(data);
      toast[data.valid ? "success" : "error"](data.valid ? "Valid W3C Credential" : "Credential invalid or revoked");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Verification error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-6 space-y-6">
      <Link href="/issuer/dashboard" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={15} /> Back to Issuer Dashboard
      </Link>

      <div className="card p-6 sm:p-8 space-y-5">
        <h1 className="text-2xl font-extrabold text-neutral-900 flex items-center gap-2">
          <ShieldCheck size={22} className="text-blue-600" /> Verify W3C Credential
        </h1>

        <form onSubmit={verify} className="flex gap-2">
          <input
            className="field font-mono text-xs"
            required
            value={credentialId}
            onChange={(e) => setCredentialId(e.target.value)}
            placeholder="Credential ID (e.g. VC-2026-HONEY-ORG)"
          />
          <button type="submit" disabled={loading} className="btn btn-primary bg-blue-600 hover:bg-blue-700 shrink-0">
            {loading && <Loader2 size={14} className="animate-spin" />}
            Verify
          </button>
        </form>

        {result && (
          <pre className="rounded-2xl bg-neutral-950 text-emerald-300 p-4 text-xs overflow-auto">
            {JSON.stringify(result, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}

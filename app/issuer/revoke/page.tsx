"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Ban, Loader2 } from "lucide-react";

export default function IssuerRevokePage() {
  const [credentialId, setCredentialId] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRevoke = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credentialId.trim() || !reason.trim()) {
      toast.error("Credential ID and revocation reason are required");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/credentials/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credentialId: credentialId.trim(), reason: reason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Revocation failed");
      toast.success(`Credential ${credentialId} revoked`);
      setCredentialId("");
      setReason("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Revocation failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto py-6 space-y-6">
      <Link href="/issuer/dashboard" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={15} /> Back to Issuer Dashboard
      </Link>

      <div className="card p-6 sm:p-8 space-y-5">
        <h1 className="text-2xl font-extrabold text-neutral-900 flex items-center gap-2">
          <Ban size={22} className="text-red-600" /> Revoke Credential
        </h1>
        <p className="text-xs text-neutral-500">
          Revoking a credential immediately blocks affected listings from appearing as verified.
        </p>

        <form onSubmit={handleRevoke} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Credential ID *</label>
            <input
              className="field font-mono text-xs"
              required
              value={credentialId}
              onChange={(e) => setCredentialId(e.target.value)}
              placeholder="VC-2026-..."
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Reason for Revocation *</label>
            <textarea
              rows={3}
              className="field"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Failed lab quality audit / expired compliance..."
            />
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary bg-red-600 hover:bg-red-700 w-full disabled:opacity-60">
            {loading && <Loader2 size={15} className="animate-spin" />}
            Confirm Revocation
          </button>
        </form>
      </div>
    </div>
  );
}

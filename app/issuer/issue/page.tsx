"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, FileBadge, Loader2 } from "lucide-react";

export default function IssuerIssuePage() {
  const router = useRouter();
  const [credentialType, setCredentialType] = useState<"ProductCredential" | "SellerCredential">("ProductCredential");
  const [name, setName] = useState("");
  const [issuerName, setIssuerName] = useState("TrustCart Registry Authority (Demo)");
  const [walletAddress, setWalletAddress] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [claimsInput, setClaimsInput] = useState("100% Organic, Lab Tested");
  const [validDays, setValidDays] = useState("365");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const claims = claimsInput
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);

      const res = await fetch("/api/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credentialType,
          name,
          issuerName,
          holderWallet: walletAddress.trim() || undefined,
          subjectId: subjectId.trim() || `subj-${Date.now()}`,
          claims,
          validDays: Number(validDays) || 365,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to issue credential");
      toast.success(`Issued credential ${data.credential?.id || ""}`);
      router.push("/issuer/credentials");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Issuance failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-6 space-y-6">
      <Link href="/issuer/dashboard" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={15} /> Back to Issuer Dashboard
      </Link>

      <div className="card p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <FileBadge size={20} />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-blue-600">W3C VC 2.0</p>
            <h1 className="text-2xl font-extrabold text-neutral-900">Issue Verifiable Credential</h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Credential Type</label>
              <select className="field" value={credentialType} onChange={(e) => setCredentialType(e.target.value as typeof credentialType)}>
                <option value="ProductCredential">ProductCredential</option>
                <option value="SellerCredential">SellerCredential</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Validity (Days)</label>
              <input type="number" min="1" max="3650" className="field" value={validDays} onChange={(e) => setValidDays(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Certification Name *</label>
            <input className="field" required value={name} onChange={(e) => setName(e.target.value)} placeholder="NPOP Organic Certification" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Issuing Organization *</label>
            <input className="field" required value={issuerName} onChange={(e) => setIssuerName(e.target.value)} />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Recipient Wallet (0x...)</label>
              <input className="field font-mono text-xs" value={walletAddress} onChange={(e) => setWalletAddress(e.target.value)} placeholder="Optional — defaults to session wallet" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Subject / Product ID</label>
              <input className="field font-mono text-xs" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} placeholder="e.g. honey-001" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Attested Claims (comma-separated) *</label>
            <input className="field" required value={claimsInput} onChange={(e) => setClaimsInput(e.target.value)} />
          </div>

          <button type="submit" disabled={submitting} className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full disabled:opacity-60">
            {submitting && <Loader2 size={15} className="animate-spin" />}
            Sign &amp; Issue ES256 Credential
          </button>
        </form>
      </div>
    </div>
  );
}

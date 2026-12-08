"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CredentialRecord } from "@/lib/types";
import { toast } from "sonner";
import { Lock, Plus, ShieldAlert, ShieldCheck } from "lucide-react";

interface AdminData {
  stats: {
    totalUsers: number;
    totalSellers: number;
    totalBuyers: number;
    totalProducts: number;
    verifiedProducts: number;
    pendingCredentials: number;
    revokedCredentials: number;
    totalIssuers: number;
    totalOrders: number;
  };
  issuers: { id: string; name: string; issuer_did: string; wallet_address: string; active: number }[];
  credentials: CredentialRecord[];
  activities: { id: string; actor_wallet: string; action: string; target_id: string; details: string; created_at: string }[];
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminData | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [issuerName, setIssuerName] = useState("");
  const [issuerWallet, setIssuerWallet] = useState("");

  const loadAdmin = async () => {
    const res = await fetch("/api/admin");
    if (!res.ok) {
      const err = await res.json();
      setAuthError(err.error || "Admin authorization required");
      setData(null);
      return;
    }
    setAuthError(null);
    setData(await res.json());
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  const addIssuer = async () => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add_issuer", name: issuerName, walletAddress: issuerWallet }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || "Failed to add issuer");
      return;
    }
    toast.success("Issuer registered");
    setIssuerName("");
    setIssuerWallet("");
    loadAdmin();
  };

  const toggleIssuer = async (issuerId: string) => {
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_issuer", issuerId }),
    });
    toast.success("Issuer status updated");
    loadAdmin();
  };

  const revokeCredential = async (credentialId: string) => {
    const res = await fetch("/api/credentials/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credentialId, reason: "Revoked by TrustCart Admin" }),
    });
    if (res.ok) {
      toast.success(`Revoked ${credentialId}`);
      loadAdmin();
    }
  };

  if (authError) {
    return (
      <div className="max-w-lg mx-auto card p-10 text-center mt-10">
        <span className="mx-auto h-12 w-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-4">
          <Lock size={22} />
        </span>
        <h1 className="text-2xl font-extrabold text-neutral-900">Admin Access Protected</h1>
        <p className="text-sm text-neutral-500 mt-2">{authError}</p>
        <p className="text-xs text-neutral-400 mt-2">
          Sign in with an Admin wallet via SIWE or use the Admin Demo key on /login.
        </p>
        <Link href="/login" className="btn btn-primary bg-blue-600 hover:bg-blue-700 mt-6">
          Authenticate on /login
        </Link>
      </div>
    );
  }

  if (!data) {
    return <div className="max-w-6xl mx-auto card p-10 text-center text-neutral-500">Loading admin console...</div>;
  }

  return (
    <div className="max-w-6xl mx-auto py-4 space-y-8">
      <div>
        <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Admin Governance</p>
        <h1 className="text-3xl font-extrabold text-neutral-900 mt-1">TrustCart Admin Dashboard</h1>
        <p className="text-xs text-neutral-500 mt-1">Server-side role-protected registry, issuer, and revocation monitor.</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          ["Total Users", data.stats.totalUsers],
          ["Sellers / Buyers", `${data.stats.totalSellers} / ${data.stats.totalBuyers}`],
          ["Verified Products", `${data.stats.verifiedProducts} / ${data.stats.totalProducts}`],
          ["Revoked Credentials", data.stats.revokedCredentials],
        ].map(([label, val]) => (
          <div key={String(label)} className="card p-5">
            <p className="text-xs text-neutral-500">{label}</p>
            <p className="text-2xl font-extrabold text-neutral-900 mt-1.5">{val}</p>
          </div>
        ))}
      </div>

      {/* Manage Issuers */}
      <section className="card p-6 space-y-4">
        <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
          <ShieldCheck size={18} className="text-blue-600" /> Credential Issuers ({data.issuers.length})
        </h2>
        <div className="flex flex-wrap gap-3">
          <input
            value={issuerName}
            onChange={(e) => setIssuerName(e.target.value)}
            placeholder="Issuer name (e.g. Organic India Council)"
            className="field flex-1 min-w-[200px]"
          />
          <input
            value={issuerWallet}
            onChange={(e) => setIssuerWallet(e.target.value)}
            placeholder="Issuer wallet address (0x...)"
            className="field flex-1 min-w-[220px]"
          />
          <button onClick={addIssuer} className="btn btn-primary bg-blue-600 hover:bg-blue-700">
            <Plus size={15} /> Add Issuer
          </button>
        </div>
        <div className="divide-y divide-neutral-100 text-sm">
          {data.issuers.map((iss) => (
            <div key={iss.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold text-neutral-900">{iss.name}</p>
                <p className="font-mono text-xs text-neutral-400">{iss.issuer_did}</p>
              </div>
              <button onClick={() => toggleIssuer(iss.id)} className="btn btn-secondary !py-1.5 !px-3 text-xs">
                {iss.active ? "Active (Click to Disable)" : "Disabled (Click to Enable)"}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Review & Revoke Credentials */}
      <section className="card p-6 space-y-4">
        <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
          <ShieldAlert size={18} className="text-amber-600" /> Credentials Review & Revocation
        </h2>
        <div className="divide-y divide-neutral-100 text-sm">
          {data.credentials.map((c) => (
            <div key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold text-neutral-900">
                  {c.name} <span className="font-mono text-xs text-neutral-400">({c.id})</span>
                </p>
                <p className="text-xs text-neutral-500">Claims: {c.claims.join(", ")}</p>
              </div>
              {c.revoked ? (
                <span className="text-xs font-bold text-red-600">REVOKED</span>
              ) : (
                <button
                  onClick={() => revokeCredential(c.id)}
                  className="btn btn-secondary text-red-600 !py-1.5 !px-3 text-xs"
                >
                  Revoke Credential
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Platform Activity */}
      <section className="card p-6">
        <h2 className="font-bold text-lg text-neutral-900 mb-3">Platform Activity Log</h2>
        <div className="space-y-2 text-xs">
          {data.activities.map((a) => (
            <div key={a.id} className="rounded-xl bg-neutral-50 border border-neutral-200 p-3 flex flex-wrap justify-between gap-2">
              <span>
                <b>{a.action}</b> · {a.target_id} — {a.details}
              </span>
              <span className="font-mono text-neutral-400">{a.created_at.slice(0, 19).replace("T", " ")}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

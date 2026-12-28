"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CredentialRecord } from "@/lib/types";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { Ban, CheckCircle2, FileBadge, Plus, ShieldCheck } from "lucide-react";

export default function IssuerDashboardPage() {
  const [credentials, setCredentials] = useState<CredentialRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchJsonWithWakeup<{ credentials?: CredentialRecord[] }>("/api/credentials")
      .then((d) => setCredentials(d.credentials || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const now = Date.now();
  const total = credentials.length;
  const revoked = credentials.filter((c) => c.revoked).length;
  const expired = credentials.filter((c) => !c.revoked && new Date(c.expiresAt).getTime() < now).length;
  const active = total - revoked - expired;

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Issuer Authority</p>
          <h1 className="text-3xl font-extrabold text-neutral-900 mt-1">Issuer Portal</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Issue, verify, and revoke W3C Verifiable Credentials 2.0 (ES256 JWT-VC).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/issuer/verify" className="btn btn-secondary text-xs">
            <ShieldCheck size={14} /> Verify Credential
          </Link>
          <Link href="/issuer/revoke" className="btn btn-secondary text-xs text-red-600">
            <Ban size={14} /> Revoke
          </Link>
          <Link href="/issuer/issue" className="btn btn-primary bg-blue-600 hover:bg-blue-700 text-xs">
            <Plus size={14} /> Issue Credential
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          ["Total Issued", String(total), "text-neutral-900"],
          ["Active", String(active), "text-emerald-600"],
          ["Expired", String(expired), "text-amber-600"],
          ["Revoked", String(revoked), "text-red-600"],
        ].map(([label, val, cls]) => (
          <div key={label} className="card p-5">
            <p className="text-xs text-neutral-500 font-medium">{label}</p>
            <p className={`text-3xl font-extrabold mt-2 ${cls}`}>{loading ? "—" : val}</p>
          </div>
        ))}
      </div>

      <div className="card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
            <FileBadge size={18} className="text-blue-600" /> Recent Credentials
          </h2>
          <Link href="/issuer/credentials" className="text-xs font-semibold text-blue-600 hover:underline">
            View All ({total}) →
          </Link>
        </div>

        <div className="space-y-2.5">
          {credentials.slice(0, 6).map((c) => {
            const isExp = !c.revoked && new Date(c.expiresAt).getTime() < now;
            return (
              <Link
                key={c.id}
                href={`/issuer/credentials/${c.id}`}
                className="rounded-2xl border border-neutral-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3 hover:border-blue-300 transition"
              >
                <div>
                  <p className="font-mono text-xs font-bold text-neutral-500">{c.id} · {c.credentialType}</p>
                  <p className="font-bold text-neutral-900 mt-0.5">{c.name}</p>
                  <p className="text-xs text-neutral-500">Issuer: {c.issuerName}</p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                    c.revoked
                      ? "bg-red-50 text-red-700"
                      : isExp
                      ? "bg-amber-50 text-amber-800"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  <CheckCircle2 size={12} /> {c.revoked ? "Revoked" : isExp ? "Expired" : "Active"}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CredentialRecord } from "@/lib/types";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { ArrowLeft, Plus } from "lucide-react";

export default function IssuerCredentialsListPage() {
  const [credentials, setCredentials] = useState<CredentialRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchJsonWithWakeup<{ credentials?: CredentialRecord[] }>("/api/credentials")
      .then((d) => setCredentials(d.credentials || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/issuer/dashboard" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
            <ArrowLeft size={15} /> Back to Issuer Dashboard
          </Link>
          <h1 className="text-3xl font-extrabold text-neutral-900 mt-2">All Issued Credentials ({credentials.length})</h1>
        </div>
        <Link href="/issuer/issue" className="btn btn-primary bg-blue-600 hover:bg-blue-700 text-xs">
          <Plus size={14} /> Issue Credential
        </Link>
      </div>

      {loading ? (
        <div className="card h-48 animate-pulse bg-neutral-100" />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {credentials.map((c) => {
            const expired = !c.revoked && new Date(c.expiresAt).getTime() < Date.now();
            return (
              <Link key={c.id} href={`/issuer/credentials/${c.id}`} className="card p-5 space-y-2 hover:border-blue-300 transition">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-neutral-500 truncate">{c.id}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold ${
                      c.revoked
                        ? "bg-red-50 text-red-700"
                        : expired
                        ? "bg-amber-50 text-amber-800"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {c.revoked ? "Revoked" : expired ? "Expired" : "Active"}
                  </span>
                </div>
                <p className="font-bold text-neutral-900">{c.name}</p>
                <p className="text-xs text-neutral-500">{c.credentialType} · {c.issuerName}</p>
                <p className="text-[11px] font-mono text-neutral-400 truncate">Holder: {c.holderDid}</p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

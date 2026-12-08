"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAccount, useChainId, usePublicClient, useSwitchChain, useWriteContract } from "wagmi";
import { AMOY_CHAIN_ID } from "@/lib/wagmi";
import { getRegistryAddress } from "@/lib/contracts";
import { anchorCredentialOnChain as anchorCredHelper, revokeCredentialOnChainIfRecorded } from "@/lib/onchainClient";
import { CredentialRecord } from "@/lib/types";
import { toast } from "sonner";
import { CheckCircle2, Copy, ExternalLink, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";

export default function CredentialManagementPage() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient({ chainId: AMOY_CHAIN_ID });
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const registryAddress = getRegistryAddress();

  const [credentials, setCredentials] = useState<CredentialRecord[]>([]);
  const [credType, setCredType] = useState<"SellerCredential" | "ProductCredential">("ProductCredential");
  const [name, setName] = useState("Organic & FSSAI Bundle");
  const [holderWallet, setHolderWallet] = useState("0x71C7656EC7ab88b098defB751B7401B5f6d8976F");
  const [claimsInput, setClaimsInput] = useState("100% Organic, FSSAI Registered");
  const [expDays, setExpDays] = useState("365");
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [verifyMap, setVerifyMap] = useState<
    Record<
      string,
      {
        valid: boolean;
        signatureValid: boolean;
        expired: boolean;
        revoked: boolean;
        onChain?: { configured: boolean; recorded: boolean; valid: boolean; revoked: boolean; expired: boolean } | null;
      }
    >
  >({});

  const loadCreds = async () => {
    const res = await fetch("/api/credentials");
    const data = await res.json();
    setCredentials(data.credentials || []);
  };

  useEffect(() => {
    loadCreds();
  }, []);

  const anchorCredentialOnChain = async (
    credentialId: string,
    holderDid: string,
    expiresAt: string,
    silentIfNotIssuer = false
  ) => {
    try {
      const res = await anchorCredHelper({
        credentialId,
        holderDid,
        expiresAt,
        address,
        isConnected,
        chainId,
        switchChainAsync,
        writeContractAsync,
        publicClient,
      });
      if (res.reason === "not_configured") {
        if (!silentIfNotIssuer) {
          toast.error("Connect an active issuer wallet and configure NEXT_PUBLIC_CREDENTIAL_REGISTRY_ADDRESS.");
        }
        return;
      }
      if (res.reason === "not_issuer") {
        if (!silentIfNotIssuer) {
          toast.error("Connected wallet is not an active issuer on CredentialRegistry.");
        }
        return;
      }
      toast.success(`Anchored ${credentialId} on Polygon Amoy!`);
      loadCreds();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "On-chain anchoring cancelled or failed");
    }
  };

  const issueCredential = async () => {
    const res = await fetch("/api/credentials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        credentialType: credType,
        name,
        holderWallet,
        claims: claimsInput.split(",").map((s) => s.trim()).filter(Boolean),
        expiresInDays: Number(expDays) || 365,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Sign in on /login to issue credentials");
      return;
    }
    toast.success(`Issued ES256-signed W3C VC (${data.id})`);
    if (registryAddress && isConnected && address) {
      await anchorCredentialOnChain(data.id, data.holderDid, data.expiresAt, true);
    }
    loadCreds();
  };

  const verifyCredential = async (credentialId: string) => {
    const res = await fetch("/api/credentials/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credentialId }),
    });
    const data = await res.json();
    setVerifyMap((prev) => ({ ...prev, [credentialId]: data }));
    if (data.valid) toast.success(`${credentialId}: Valid ES256 signature`);
    else toast.error(`${credentialId}: ${data.revoked ? "Revoked" : data.expired ? "Expired" : "Invalid"}`);
  };

  const revokeCredential = async (credentialId: string) => {
    const reason = "Revoked via Credential Management";
    let txHash: string | undefined;

    try {
      txHash = await revokeCredentialOnChainIfRecorded({
        credentialId,
        reason,
        address,
        isConnected,
        chainId,
        switchChainAsync,
        writeContractAsync,
        publicClient,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "On-chain revocation failed");
      return;
    }

    const res = await fetch("/api/credentials/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credentialId, reason, txHash }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Sign in on /login to revoke credentials");
      return;
    }
    toast.success(txHash ? `Revoked ${credentialId} on-chain & in registry` : `Revoked ${credentialId}`);
    loadCreds();
  };

  return (
    <div className="max-w-6xl mx-auto py-4 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">
            W3C Verifiable Credentials 2.0
          </p>
          <h1 className="text-3xl font-extrabold text-neutral-900 mt-1">Credential Management</h1>
          <p className="text-sm text-neutral-600 mt-1 max-w-2xl">
            Manage Credentials is your digital proof vault (Organic, FSSAI, Handloom certificates). Issue signed W3C
            credentials here so buyers and AI can verify your claims, or revoke them anytime.
          </p>
          <p className="text-xs font-mono text-neutral-400 mt-1">
            Registry:{" "}
            {process.env.NEXT_PUBLIC_CREDENTIAL_REGISTRY_ADDRESS
              ? `Polygon Amoy (${process.env.NEXT_PUBLIC_CREDENTIAL_REGISTRY_ADDRESS})`
              : "SQLite ES256 Registry (Amoy contract address not set in .env.local)"}
          </p>
        </div>
        <Link href="/seller/dashboard" className="btn btn-secondary text-xs">
          Back to Seller Dashboard
        </Link>
      </div>

      {/* Issue New Credential */}
      <section className="card p-6 space-y-4">
        <h2 className="font-bold text-lg text-neutral-900">Issue Signed W3C Verifiable Credential</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="block text-xs font-semibold text-neutral-700">
            Type
            <select
              className="field mt-1.5"
              value={credType}
              onChange={(e) => setCredType(e.target.value as "SellerCredential" | "ProductCredential")}
            >
              <option value="ProductCredential">ProductCredential</option>
              <option value="SellerCredential">SellerCredential</option>
            </select>
          </label>
          <label className="block text-xs font-semibold text-neutral-700">
            Credential Name
            <input className="field mt-1.5" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block text-xs font-semibold text-neutral-700">
            Holder Wallet (did:pkh)
            <input className="field mt-1.5" value={holderWallet} onChange={(e) => setHolderWallet(e.target.value)} />
          </label>
          <label className="block text-xs font-semibold text-neutral-700">
            Expiration (Days)
            <input
              type="number"
              className="field mt-1.5"
              value={expDays}
              onChange={(e) => setExpDays(e.target.value)}
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-3 items-end">
          <label className="block text-xs font-semibold text-neutral-700 flex-1 min-w-[240px]">
            Attested Claims (comma-separated)
            <input className="field mt-1.5" value={claimsInput} onChange={(e) => setClaimsInput(e.target.value)} />
          </label>
          <button onClick={issueCredential} className="btn btn-primary bg-blue-600 hover:bg-blue-700 py-2.5">
            <ShieldCheck size={15} /> Issue & Sign JWT-VC
          </button>
        </div>
      </section>

      {/* Credential Registry List */}
      <section className="space-y-4">
        <h2 className="font-bold text-lg text-neutral-900">Issued Credentials ({credentials.length})</h2>
        {credentials.map((c) => {
          const expired = new Date(c.expiresAt).getTime() < Date.now();
          const v = verifyMap[c.id];
          return (
            <div key={c.id} className="card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-neutral-900">{c.name}</span>
                    <span className="font-mono text-xs text-neutral-400">{c.id}</span>
                    <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-700">
                      {c.credentialType}
                    </span>
                    <span className="rounded-full bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold">
                      {c.isDemo ? "Demo VC · ES256 Signed" : "Production VC"}
                    </span>
                    {c.revoked ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 text-red-700 border border-red-200 px-2.5 py-0.5 text-[11px] font-bold">
                        <XCircle size={11} /> Revoked
                      </span>
                    ) : expired ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold">
                        <ShieldAlert size={11} /> Expired
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold">
                        <CheckCircle2 size={11} /> Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-500 mt-1">
                    Issuer: {c.issuerName} · Holder: <span className="font-mono">{c.holderDid}</span>
                  </p>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Claims: <b>{c.claims.join(", ")}</b> · Expires: {c.expiresAt.slice(0, 10)}
                  </p>
                  {c.onChainTxHash && (
                    <a
                      href={`https://amoy.polygonscan.com/tx/${c.onChainTxHash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[11px] text-blue-600 inline-flex items-center gap-1 mt-1 hover:underline"
                    >
                      On-Chain Tx: {c.onChainTxHash.slice(0, 18)}... <ExternalLink size={11} />
                    </a>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {registryAddress && isConnected && !c.onChainTxHash && !c.revoked && (
                    <button
                      onClick={() => anchorCredentialOnChain(c.id, c.holderDid, c.expiresAt)}
                      className="btn btn-secondary text-blue-700 !py-1.5 !px-3 text-xs"
                    >
                      Anchor On-Chain
                    </button>
                  )}
                  <button onClick={() => verifyCredential(c.id)} className="btn btn-secondary !py-1.5 !px-3 text-xs">
                    Verify Signature
                  </button>
                  <button
                    onClick={() => setInspectId(inspectId === c.id ? null : c.id)}
                    className="btn btn-secondary !py-1.5 !px-3 text-xs"
                  >
                    {inspectId === c.id ? "Hide JSON" : "View VC"}
                  </button>
                  {!c.revoked && (
                    <button
                      onClick={() => revokeCredential(c.id)}
                      className="btn btn-secondary text-red-600 !py-1.5 !px-3 text-xs"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>

              {v && (
                <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3 text-xs space-y-1">
                  <p>
                    Cryptographic ES256 Signature:{" "}
                    <b className={v.signatureValid ? "text-emerald-700" : "text-red-600"}>
                      {v.signatureValid ? "VALID" : "INVALID"}
                    </b>{" "}
                    · Revoked: <b>{String(v.revoked)}</b> · Expired: <b>{String(v.expired)}</b>
                  </p>
                  {v.onChain?.configured && (
                    <p>
                      Polygon Amoy CredentialRegistry:{" "}
                      <b className={v.onChain.recorded ? (v.onChain.valid ? "text-emerald-700" : "text-red-600") : "text-neutral-600"}>
                        {!v.onChain.recorded
                          ? "Not anchored on-chain"
                          : v.onChain.revoked
                          ? "REVOKED ON-CHAIN"
                          : v.onChain.expired
                          ? "EXPIRED ON-CHAIN"
                          : "VALID ON-CHAIN"}
                      </b>
                    </p>
                  )}
                </div>
              )}

              {inspectId === c.id && (
                <div className="relative">
                  <button
                    aria-label="Copy VC JSON"
                    onClick={() => {
                      navigator.clipboard.writeText(JSON.stringify(c.vcJson, null, 2));
                      toast.success("Copied VC JSON");
                    }}
                    className="absolute right-2 top-2 btn btn-secondary !p-1.5 text-xs"
                  >
                    <Copy size={13} />
                  </button>
                  <pre className="rounded-xl bg-neutral-950 text-emerald-300 p-4 pt-10 text-[11px] overflow-auto max-h-60">
                    {JSON.stringify(c.vcJson, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}

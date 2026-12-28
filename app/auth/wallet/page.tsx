"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useAccount,
  useChainId,
  useConnect,
  useDisconnect,
  useSignMessage,
  useSwitchChain,
} from "wagmi";
import { SiweMessage } from "siwe";
import { AMOY_CHAIN_ID } from "@/lib/wagmi";
import { UserRole } from "@/lib/types";
import { toast } from "sonner";
import { ArrowLeft, Loader2, ShieldCheck, Wallet } from "lucide-react";

export default function WalletAuthPage() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync } = useSwitchChain();
  const { signMessageAsync } = useSignMessage();

  const [role, setRole] = useState<UserRole>("buyer");
  const [signing, setSigning] = useState(false);

  const handleSiwe = async () => {
    if (!address) {
      toast.error("Connect your wallet first.");
      return;
    }
    setSigning(true);
    try {
      if (chainId !== AMOY_CHAIN_ID) {
        await switchChainAsync({ chainId: AMOY_CHAIN_ID });
      }
      const nonceRes = await fetch("/api/auth/nonce");
      const { nonce } = await nonceRes.json();

      const msg = new SiweMessage({
        domain: window.location.host,
        address,
        statement: `Sign in to TrustCart (${role.toUpperCase()}) on Polygon Amoy Testnet.`,
        uri: window.location.origin,
        version: "1",
        chainId: AMOY_CHAIN_ID,
        nonce,
      });

      const prepared = msg.prepareMessage();
      const signature = await signMessageAsync({ message: prepared });

      const verifyRes = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: prepared, signature, role }),
      });
      const data = await verifyRes.json();
      if (!verifyRes.ok) throw new Error(data.error || "SIWE verification failed");

      window.dispatchEvent(new Event("trustcart-auth-change"));
      toast.success("Signed in with Ethereum (SIWE)!");
      router.push(role === "seller" ? "/seller/dashboard" : "/marketplace");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Wallet sign-in failed");
    } finally {
      setSigning(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-10 space-y-6">
      <Link href="/login" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={15} /> Back to Login
      </Link>

      <div className="card p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Wallet size={20} />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-blue-600">Web3 SIWE</p>
            <h1 className="text-xl font-extrabold text-neutral-900">Sign In With Wallet</h1>
          </div>
        </div>

        <p className="text-xs text-neutral-600 leading-relaxed">
          Authenticate using your Polygon Amoy wallet (did:pkh). TrustCart never asks for private keys or seed phrases.
        </p>

        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Account Role</label>
          <div className="grid grid-cols-2 gap-2">
            {(["buyer", "seller"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`rounded-xl border py-2 text-xs font-semibold capitalize transition ${
                  role === r ? "bg-blue-600 text-white border-blue-600" : "bg-white text-neutral-700 border-neutral-200"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {!isConnected ? (
          <div className="space-y-2">
            {connectors.map((c) => (
              <button
                key={c.uid}
                type="button"
                disabled={isPending}
                onClick={() => connect({ connector: c })}
                className="btn btn-primary bg-neutral-900 hover:bg-neutral-800 w-full"
              >
                <Wallet size={15} /> Connect {c.name}
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3 text-xs">
              <p className="text-neutral-500">Connected Wallet</p>
              <p className="font-mono font-semibold text-neutral-900 mt-0.5 break-all">{address}</p>
            </div>
            <button
              type="button"
              disabled={signing}
              onClick={handleSiwe}
              className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full disabled:opacity-60"
            >
              {signing ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />}
              Sign SIWE Message &amp; Continue
            </button>
            <button type="button" onClick={() => disconnect()} className="btn btn-secondary w-full">
              Disconnect Wallet
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

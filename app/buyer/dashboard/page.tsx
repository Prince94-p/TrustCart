"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAccount, useChainId, useDisconnect, usePublicClient, useSwitchChain, useWriteContract } from "wagmi";
import { AMOY_CHAIN_ID } from "@/lib/wagmi";
import { executeEscrowActionOnChain } from "@/lib/onchainClient";
import { OrderRecord, SessionUser } from "@/lib/types";
import { toast } from "sonner";
import {
  CheckCircle2,
  ExternalLink,
  Lock,
  PackageCheck,
  Plus,
  ShieldCheck,
  Trash2,
  User,
  Wallet,
} from "lucide-react";

interface WalletRow {
  id: string;
  wallet_address: string;
  chain_id: number;
  last_siwe_at: string | null;
}

export default function BuyerDashboardPage() {
  const { address: metamaskAddr, isConnected } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient({ chainId: AMOY_CHAIN_ID });
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const { disconnect } = useDisconnect();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [displayName, setDisplayName] = useState("");
  const [newWallet, setNewWallet] = useState("");

  const loadData = async () => {
    try {
      const sRes = await fetch("/api/auth/session");
      const sData = await sRes.json();
      if (!sData.user) {
        setUser(null);
        setLoading(false);
        return;
      }
      setUser(sData.user);
      setDisplayName(sData.user.displayName || "");

      const [pRes, oRes] = await Promise.all([fetch("/api/profile"), fetch("/api/orders")]);
      const pData = await pRes.json();
      const oData = await oRes.json();
      setWallets(pData.wallets || []);
      setOrders(oData.orders || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) {
    return <div className="max-w-6xl mx-auto card p-10 text-center text-neutral-500">Loading buyer profile...</div>;
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto card p-10 text-center mt-10">
        <span className="mx-auto h-12 w-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
          <Lock size={22} />
        </span>
        <h1 className="text-2xl font-extrabold text-neutral-900">Sign in to view your Profile & Purchases</h1>
        <p className="text-sm text-neutral-500 mt-2">
          Log in or register on TrustCart to manage your connected wallets and track old purchases.
        </p>
        <Link href="/login" className="btn btn-primary bg-blue-600 hover:bg-blue-700 mt-6">
          Go to Login / Register
        </Link>
      </div>
    );
  }

  const walletSet = new Set([
    user.walletAddress.toLowerCase(),
    ...wallets.map((w) => w.wallet_address.toLowerCase()),
  ]);
  const myOrders = orders.filter((o) => walletSet.has(o.buyerWallet.toLowerCase()));
  const activeOrders = myOrders.filter((o) => o.escrowStatus === "FUNDED" || o.escrowStatus === "SHIPPED");
  const completedOrders = myOrders.filter((o) => o.escrowStatus === "DELIVERED");

  const saveName = async () => {
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName }),
    });
    if (res.ok) {
      toast.success("Profile name updated");
      window.dispatchEvent(new Event("trustcart-auth-change"));
      loadData();
    }
  };

  const addWallet = async (addrToAdd: string) => {
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addWalletAddress: addrToAdd }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || "Failed to link wallet");
      return;
    }
    toast.success("Wallet linked to your profile");
    setNewWallet("");
    window.dispatchEvent(new Event("trustcart-auth-change"));
    loadData();
  };

  const removeWallet = async (walletId: string) => {
    await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ removeWalletId: walletId }),
    });
    toast.info("Wallet removed from profile");
    loadData();
  };

  const confirmDelivery = async (order: OrderRecord) => {
    let txHash: string | undefined;

    if (order.paymentMode === "onchain") {
      try {
        txHash = await executeEscrowActionOnChain({
          action: "DELIVERED",
          orderIdOrKey: order.onChainOrderId || order.id,
          isConnected,
          chainId,
          switchChainAsync,
          writeContractAsync,
          publicClient,
        });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Wallet confirmation rejected");
        return;
      }
    }

    const res = await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ escrowStatus: "DELIVERED", txHash }),
    });
    if (!res.ok) {
      toast.error("Failed to confirm delivery");
      return;
    }
    toast.success("Delivery confirmed · Escrow released");
    loadData();
  };

  return (
    <div className="max-w-6xl mx-auto py-4 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Buyer Profile & Orders</p>
          <h1 className="text-3xl font-extrabold text-neutral-900 mt-1">Welcome, {user.displayName}</h1>
          <p className="text-xs font-mono text-neutral-500 mt-1">Active DID: {user.did}</p>
        </div>
        <Link href="/marketplace" className="btn btn-primary bg-blue-600 hover:bg-blue-700 text-xs">
          Shop Marketplace
        </Link>
      </div>

      {/* Stats */}
      <div className="grid sm:grid-cols-4 gap-4">
        {[
          ["My Purchases", String(myOrders.length), "text-neutral-900"],
          ["Active Escrow", String(activeOrders.length), "text-blue-600"],
          ["Completed", String(completedOrders.length), "text-emerald-600"],
          ["Linked Wallets", String(wallets.length), "text-neutral-900"],
        ].map(([label, val, color]) => (
          <div key={label} className="card p-5">
            <p className="text-xs text-neutral-500 font-medium">{label}</p>
            <p className={`text-2xl font-extrabold mt-2 ${color}`}>{val}</p>
          </div>
        ))}
      </div>

      {/* Buyer Profile & Multi-Wallet Management */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="card p-6 space-y-4">
          <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
            <User size={18} className="text-blue-600" /> Profile Details
          </h2>
          <div className="flex gap-2 items-end">
            <label className="block text-xs font-semibold text-neutral-700 flex-1">
              Display Name
              <input
                className="field mt-1.5"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </label>
            <button onClick={saveName} className="btn btn-primary bg-blue-600 hover:bg-blue-700 !py-2.5 text-xs">
              Save
            </button>
          </div>
          <div className="rounded-xl bg-neutral-100/80 border border-neutral-200 p-3 text-xs space-y-1">
            <p><span className="text-neutral-500">Primary Wallet:</span> <span className="font-mono font-semibold">{user.walletAddress}</span></p>
            <p><span className="text-neutral-500">Role:</span> <span className="font-semibold uppercase">{user.role}</span></p>
          </div>
        </section>

        <section className="card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
              <Wallet size={18} className="text-blue-600" /> Connected Wallets
            </h2>
            {isConnected && (
              <button
                onClick={() => {
                  disconnect();
                  toast.info("MetaMask disconnected");
                }}
                className="text-xs font-semibold text-red-600 hover:underline"
              >
                Disconnect MetaMask
              </button>
            )}
          </div>

          <div className="space-y-2 max-h-40 overflow-y-auto">
            {wallets.map((w) => (
              <div
                key={w.id}
                className="rounded-xl border border-neutral-200 bg-white px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-mono text-neutral-800 truncate">{w.wallet_address}</span>
                {wallets.length > 1 && (
                  <button
                    onClick={() => removeWallet(w.id)}
                    className="text-red-600 hover:text-red-700 shrink-0"
                    title="Remove wallet"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              value={newWallet}
              onChange={(e) => setNewWallet(e.target.value)}
              placeholder="Add new wallet (0x...)"
              className="field flex-1 min-w-[200px]"
            />
            <button
              onClick={() => addWallet(newWallet)}
              className="btn btn-secondary text-xs !py-2"
            >
              <Plus size={14} /> Add Wallet
            </button>
            {isConnected && metamaskAddr && !walletSet.has(metamaskAddr.toLowerCase()) && (
              <button
                onClick={() => addWallet(metamaskAddr)}
                className="btn btn-primary bg-blue-600 hover:bg-blue-700 text-xs !py-2"
              >
                Link MetaMask ({metamaskAddr.slice(0, 6)}...)
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Old Purchases & Escrow Tracking */}
      <section className="card p-6 overflow-x-auto">
        <h2 className="font-bold text-lg text-neutral-900 mb-4">Old Purchases & Escrow History</h2>
        {myOrders.length === 0 ? (
          <div className="text-center py-8 text-sm text-neutral-500">
            No purchases found for your connected wallet(s) yet.{" "}
            <Link href="/marketplace" className="text-blue-600 font-semibold underline">
              Browse Marketplace →
            </Link>
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-neutral-400 border-b border-neutral-200">
              <tr>
                <th className="py-3 pr-4">Order</th>
                <th className="py-3 pr-4">Product</th>
                <th className="py-3 pr-4">Amount</th>
                <th className="py-3 pr-4">Escrow Status</th>
                <th className="py-3 pr-4">Tx</th>
                <th className="py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {myOrders.map((o) => (
                <tr key={o.id}>
                  <td className="py-3.5 pr-4 font-mono text-xs font-bold">
                    <Link href={`/orders/${o.id}`} className="text-blue-600 hover:underline">
                      {o.id}
                    </Link>
                  </td>
                  <td className="py-3.5 pr-4">
                    <Link href={`/product/${o.productId}`} className="font-semibold text-neutral-900 hover:underline">
                      {o.productTitle}
                    </Link>
                    <p className="text-xs text-neutral-400">{o.sellerName}</p>
                  </td>
                  <td className="py-3.5 pr-4 font-semibold">{o.amountPol.toFixed(3)} POL</td>
                  <td className="py-3.5 pr-4">
                    <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-bold text-neutral-800">
                      {o.escrowStatus}
                    </span>
                  </td>
                  <td className="py-3.5 pr-4 text-xs">
                    {o.paymentMode === "onchain" ? (
                      <a
                        href={`https://amoy.polygonscan.com/tx/${o.txHash}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-blue-600 inline-flex items-center gap-1"
                      >
                        {o.txHash.slice(0, 12)}... <ExternalLink size={11} />
                      </a>
                    ) : (
                      <span className="font-mono text-neutral-400">{o.txHash.slice(0, 12)}... (sim)</span>
                    )}
                  </td>
                  <td className="py-3.5 flex flex-wrap gap-2">
                    <Link href={`/orders/${o.id}`} className="btn btn-secondary !py-1.5 !px-3 text-xs">
                      <PackageCheck size={13} /> Track
                    </Link>
                    <Link href={`/product/${o.productId}`} className="btn btn-secondary !py-1.5 !px-3 text-xs">
                      <ShieldCheck size={13} /> Proof
                    </Link>
                    {o.escrowStatus === "SHIPPED" && (
                      <button
                        onClick={() => confirmDelivery(o)}
                        className="btn btn-primary bg-emerald-600 hover:bg-emerald-700 !py-1.5 !px-3 text-xs"
                      >
                        <CheckCircle2 size={13} /> Confirm Delivery
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

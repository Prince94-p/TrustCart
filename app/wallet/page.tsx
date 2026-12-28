"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatUnits } from "viem";
import {
  useAccount,
  useBalance,
  useChainId,
  useConnect,
  useDisconnect,
  useSwitchChain,
} from "wagmi";
import { AMOY_CHAIN_ID } from "@/lib/wagmi";
import { OrderRecord } from "@/lib/types";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { toast } from "sonner";
import {
  AlertTriangle,
  Copy,
  ExternalLink,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from "lucide-react";

export default function WalletPage() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync } = useSwitchChain();
  const { data: balance } = useBalance({ address, chainId: AMOY_CHAIN_ID });

  const [orders, setOrders] = useState<OrderRecord[]>([]);

  useEffect(() => {
    fetchJsonWithWakeup<{ orders?: OrderRecord[] }>("/api/orders")
      .then((d) => setOrders(d.orders || []))
      .catch(() => {});
  }, []);

  const wrongNetwork = isConnected && chainId !== AMOY_CHAIN_ID;
  const walletOrders = address
    ? orders.filter(
        (o) =>
          o.buyerWallet.toLowerCase() === address.toLowerCase() ||
          o.sellerWallet.toLowerCase() === address.toLowerCase()
      )
    : [];

  return (
    <div className="max-w-4xl mx-auto py-6 space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Web3 Wallet</p>
        <h1 className="text-3xl font-extrabold text-neutral-900 mt-1">Wallet Management</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Polygon Amoy Testnet (Chain 80002). Disconnecting your wallet does not affect your email account.
        </p>
      </div>

      {!isConnected || !address ? (
        <div className="card p-8 text-center space-y-4">
          <span className="mx-auto h-12 w-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Wallet size={24} />
          </span>
          <h2 className="text-xl font-bold text-neutral-900">
            Connect your wallet to access blockchain-powered features.
          </h2>
          <p className="text-sm text-neutral-500 max-w-md mx-auto">
            TrustCart never stores private keys or asks for seed phrases.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {connectors.map((c) => (
              <button
                key={c.uid}
                type="button"
                disabled={isPending}
                onClick={() => connect({ connector: c })}
                className="btn btn-primary bg-blue-600 hover:bg-blue-700"
              >
                <Wallet size={15} /> Connect {c.name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="h-11 w-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center">
                  <Wallet size={20} />
                </span>
                <div>
                  <p className="text-xs font-semibold text-neutral-500">Connected Address</p>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-neutral-900">
                      {address.slice(0, 6)}…{address.slice(-4)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(address);
                        toast.success("Wallet address copied");
                      }}
                      className="text-neutral-400 hover:text-neutral-800"
                      aria-label="Copy address"
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                    wrongNetwork
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200"
                  }`}
                >
                  {wrongNetwork ? `Wrong Network (Chain ${chainId})` : "Polygon Amoy (80002)"}
                </span>

                {wrongNetwork && (
                  <button
                    type="button"
                    onClick={() => switchChainAsync({ chainId: AMOY_CHAIN_ID })}
                    className="btn btn-primary bg-amber-600 hover:bg-amber-700 !py-1.5 !px-3 text-xs"
                  >
                    <RefreshCw size={13} /> Switch to Amoy
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    disconnect();
                    toast.info("Wallet disconnected");
                  }}
                  className="btn btn-secondary !py-1.5 !px-3 text-xs text-red-600"
                >
                  <LogOut size={13} /> Disconnect
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-neutral-100 text-sm">
              <div>
                <p className="text-xs text-neutral-400 font-semibold uppercase">POL Balance</p>
                <p className="font-mono font-bold text-lg text-neutral-900 mt-0.5">
                  {balance ? `${Number(formatUnits(balance.value, balance.decimals)).toFixed(4)} ${balance.symbol}` : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-neutral-400 font-semibold uppercase">DID Identifier</p>
                <p className="font-mono text-xs text-neutral-700 mt-1 break-all">
                  did:pkh:eip155:80002:{address}
                </p>
              </div>
            </div>

            {wrongNetwork && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 flex items-center gap-2">
                <AlertTriangle size={15} className="shrink-0" />
                Switch to Polygon Amoy (Chain ID 80002) before funding or releasing on-chain escrow.
              </div>
            )}
          </div>

          <div className="card p-6 space-y-3">
            <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
              <ShieldCheck size={18} className="text-blue-600" /> Wallet Escrow Transactions ({walletOrders.length})
            </h2>
            {walletOrders.length === 0 ? (
              <p className="text-sm text-neutral-500">No orders linked to this wallet address yet.</p>
            ) : (
              <div className="space-y-2.5">
                {walletOrders.map((o) => (
                  <div key={o.id} className="rounded-xl border border-neutral-200 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-neutral-900">{o.productTitle}</p>
                      <p className="font-mono text-neutral-500">{o.id} · {o.escrowStatus} · {o.amountPol.toFixed(3)} POL</p>
                    </div>
                    <Link href={`/orders/${o.id}`} className="btn btn-secondary !py-1.5 !px-3 text-xs">
                      Details <ExternalLink size={12} />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

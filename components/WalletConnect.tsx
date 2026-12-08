"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAccount, useChainId, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { AMOY_CHAIN_ID } from "@/lib/wagmi";
import { shortAddress } from "@/lib/utils";
import { AlertTriangle, LogOut, Wallet } from "lucide-react";
import { toast } from "sonner";

export default function WalletConnect() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <Link href="/login" className="btn btn-primary bg-blue-600 hover:bg-blue-700 !py-2 !px-4 text-xs">
        <Wallet size={14} /> Connect Wallet
      </Link>
    );
  }

  if (isConnected && address) {
    const wrongNetwork = chainId !== AMOY_CHAIN_ID;
    return (
      <div className="flex items-center gap-2">
        {wrongNetwork && (
          <button
            onClick={() =>
              switchChain(
                { chainId: AMOY_CHAIN_ID },
                {
                  onSuccess: () => toast.success("Switched to Polygon Amoy"),
                  onError: (e) => toast.error(e.message || "Switch network rejected"),
                }
              )
            }
            className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 px-3 py-1.5 text-xs font-semibold hover:bg-amber-200 transition"
          >
            <AlertTriangle size={13} /> Switch to Amoy
          </button>
        )}
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-mono font-semibold text-neutral-800 hover:bg-neutral-100 transition"
          title={address}
        >
          <span className={`h-2 w-2 rounded-full ${wrongNetwork ? "bg-amber-500" : "bg-emerald-500"}`} />
          {shortAddress(address)}
        </Link>
        <button
          aria-label="Disconnect wallet"
          onClick={() => {
            disconnect();
            toast.info("Wallet disconnected");
          }}
          className="h-8 w-8 rounded-full border border-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:bg-neutral-50 transition"
        >
          <LogOut size={13} />
        </button>
      </div>
    );
  }

  return (
    <button
      disabled={isPending}
      onClick={() => {
        const injectedConnector = connectors[0];
        if (!injectedConnector) {
          toast.error("No injected EVM wallet detected. Install MetaMask or use Demo Mode on /login.");
          return;
        }
        connect(
          { connector: injectedConnector },
          {
            onSuccess: () => toast.success("Wallet connected · Complete SIWE sign-in on /login"),
            onError: (e) => toast.error(e.message || "Wallet connection failed"),
          }
        );
      }}
      className="btn btn-primary bg-blue-600 hover:bg-blue-700 !py-2 !px-4 text-xs shadow-sm shadow-blue-600/20 disabled:opacity-60"
    >
      <Wallet size={14} /> {isPending ? "Connecting..." : "Connect Wallet"}
    </button>
  );
}

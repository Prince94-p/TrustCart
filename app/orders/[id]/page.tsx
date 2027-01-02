"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useAccount, useChainId, usePublicClient, useReadContract, useSwitchChain, useWriteContract } from "wagmi";
import { AMOY_CHAIN_ID, ESCROW_ABI } from "@/lib/wagmi";
import { ESCROW_STATUS_LABELS, getEscrowAddress, toBytes32Key } from "@/lib/contracts";
import { executeEscrowActionOnChain } from "@/lib/onchainClient";
import { OrderRecord } from "@/lib/types";
import OrderTimeline from "@/components/OrderTimeline";
import { toast } from "sonner";
import { ArrowLeft, Copy, ExternalLink, Printer, ShieldCheck, XCircle } from "lucide-react";

export default function OrderEscrowPage() {
  const { id } = useParams<{ id: string }>();
  const { isConnected } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient({ chainId: AMOY_CHAIN_ID });
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const escrowAddress = getEscrowAddress();
  const orderKey = order ? toBytes32Key(order.onChainOrderId || order.id) : undefined;

  const { data: onChainEscrow, refetch: refetchOnChain } = useReadContract({
    address: escrowAddress || undefined,
    abi: ESCROW_ABI,
    functionName: "escrows",
    args: orderKey ? [orderKey] : undefined,
    chainId: AMOY_CHAIN_ID,
    query: {
      enabled: Boolean(escrowAddress && orderKey && order?.paymentMode === "onchain"),
    },
  });

  const loadOrder = async () => {
    try {
      const res = await fetch(`/api/orders/${id}`);
      if (!res.ok) {
        setOrder(null);
        return;
      }
      const data = await res.json();
      setOrder(data.order || null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [id]);

  const updateStatus = async (escrowStatus: "SHIPPED" | "DELIVERED" | "REFUNDED" | "DISPUTED" | "CANCELLED") => {
    if (!order || updating) return;
    setUpdating(true);
    try {
      let txHash: string | undefined;

      if (order.paymentMode === "onchain" && escrowAddress && escrowStatus !== "CANCELLED") {
        try {
          txHash = await executeEscrowActionOnChain({
            action: escrowStatus,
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
        body: JSON.stringify({ escrowStatus, txHash }),
      });
      if (!res.ok) {
        toast.error("Failed to update escrow status");
        return;
      }
      toast.success(
        escrowStatus === "DELIVERED"
          ? "Delivery confirmed · Payment released from escrow"
          : `Escrow status updated to ${escrowStatus}`
      );
      await loadOrder();
      refetchOnChain();
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return <div className="max-w-3xl mx-auto card p-10 text-center text-neutral-500">Loading order escrow...</div>;
  }

  if (!order) {
    return (
      <div className="max-w-lg mx-auto card p-10 text-center mt-8">
        <h1 className="text-xl font-bold">Order not found</h1>
        <p className="text-sm text-neutral-500 mt-2">No order matches #{id}.</p>
        <Link href="/buyer/dashboard" className="btn btn-primary mt-5">
          Go to Buyer Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-4">
      <Link href="/buyer/dashboard" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900 mb-5">
        <ArrowLeft size={15} /> Back to Buyer Dashboard
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Order & Escrow</p>
          <h1 className="text-3xl font-extrabold text-neutral-900 mt-1">Order #{order.id}</h1>
        </div>
        <span
          className={`rounded-full px-3.5 py-1 text-xs font-bold border ${
            order.paymentMode === "onchain"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-amber-50 text-amber-800 border-amber-200"
          }`}
        >
          {order.paymentMode === "onchain" ? "Polygon Amoy On-Chain Escrow" : "Simulated Escrow Mode (Demo)"}
        </span>
      </div>

      <div className="card p-6 mt-6 grid md:grid-cols-2 gap-8">
        <div>
          <h2 className="font-bold text-neutral-900 mb-5">Escrow & Delivery Timeline</h2>
          <OrderTimeline status={order.escrowStatus} />
        </div>

        <div className="space-y-4 text-sm">
          <div>
            <p className="text-xs text-neutral-400 uppercase font-semibold">Product</p>
            <Link href={`/product/${order.productId}`} className="font-bold text-neutral-900 hover:underline mt-0.5 block">
              {order.productTitle}
            </Link>
          </div>
          <div>
            <p className="text-xs text-neutral-400 uppercase font-semibold">Buyer Wallet</p>
            <p className="font-mono text-xs text-neutral-700 break-all mt-0.5">{order.buyerWallet}</p>
          </div>
          <div>
            <p className="text-xs text-neutral-400 uppercase font-semibold">Seller ({order.sellerName})</p>
            <p className="font-mono text-xs text-neutral-700 break-all mt-0.5">{order.sellerWallet}</p>
          </div>
          <div>
            <p className="text-xs text-neutral-400 uppercase font-semibold">Escrowed Amount</p>
            <p className="font-extrabold text-lg text-blue-700 mt-0.5">
              {order.amountPol.toFixed(3)} POL (₹{order.inrPrice.toLocaleString("en-IN")})
            </p>
          </div>
          {order.paymentMode === "onchain" && onChainEscrow && (
            <div>
              <p className="text-xs text-neutral-400 uppercase font-semibold">On-Chain Contract State</p>
              <p className="font-mono text-xs text-emerald-700 font-bold mt-0.5">
                {ESCROW_STATUS_LABELS[Number(onChainEscrow[4])] || "UNKNOWN"}
              </p>
            </div>
          )}
          <div>
            <p className="text-xs text-neutral-400 uppercase font-semibold">
              {order.paymentMode === "onchain" ? "Polygon Amoy Transaction" : "Simulated Reference Hash"}
            </p>
            {order.paymentMode === "onchain" ? (
              <a
                href={`https://amoy.polygonscan.com/tx/${order.txHash}`}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-xs text-blue-600 inline-flex items-center gap-1 mt-0.5 hover:underline"
              >
                {order.txHash.slice(0, 26)}... <ExternalLink size={12} />
              </a>
            ) : (
              <button
                onClick={() => {
                  navigator.clipboard.writeText(order.txHash);
                  toast.success("Simulated tx hash copied");
                }}
                className="font-mono text-xs text-neutral-600 inline-flex items-center gap-1 mt-0.5 hover:underline"
              >
                {order.txHash.slice(0, 26)}... <Copy size={12} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Buyer Escrow Controls */}
      <div className="flex flex-wrap gap-3 mt-6 print:hidden">
        <button
          disabled={updating || (order.escrowStatus !== "SHIPPED" && order.escrowStatus !== "FUNDED")}
          onClick={() => updateStatus("DELIVERED")}
          className="btn btn-primary bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ShieldCheck size={16} /> Confirm Delivery &amp; Release Funds
        </button>

        {order.escrowStatus === "FUNDED" && order.paymentMode === "simulated" && (
          <button
            disabled={updating}
            onClick={() => updateStatus("CANCELLED")}
            className="btn btn-secondary text-red-600 border-red-200 hover:bg-red-50 disabled:opacity-50"
          >
            <XCircle size={16} /> Cancel Order
          </button>
        )}

        <button
          type="button"
          onClick={() => window.print()}
          className="btn btn-secondary"
        >
          <Printer size={15} /> Print Invoice
        </button>
        <button
          disabled={updating || order.escrowStatus === "DELIVERED" || order.escrowStatus === "REFUNDED"}
          onClick={() => updateStatus("DISPUTED")}
          className="btn btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Raise Dispute
        </button>
        <button
          disabled={updating || (order.escrowStatus !== "FUNDED" && order.escrowStatus !== "DISPUTED")}
          onClick={() => updateStatus("REFUNDED")}
          className="btn btn-secondary text-red-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Claim Refund
        </button>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useAccount, useChainId, usePublicClient, useSwitchChain, useWriteContract } from "wagmi";
import { AMOY_CHAIN_ID } from "@/lib/wagmi";
import { executeEscrowActionOnChain } from "@/lib/onchainClient";
import { OrderRecord } from "@/lib/types";
import OrderTimeline from "@/components/OrderTimeline";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { toast } from "sonner";
import { ArrowLeft, Lock, Truck } from "lucide-react";

export default function SellerOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { isConnected } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient({ chainId: AMOY_CHAIN_ID });
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();

  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [trackingId, setTrackingId] = useState("");
  const [carrier, setCarrier] = useState("Delhivery");
  const [updating, setUpdating] = useState(false);

  const loadOrder = () => {
    fetchJsonWithWakeup<{ order?: OrderRecord }>(`/api/orders/${encodeURIComponent(id)}`)
      .then((d) => setOrder(d.order || null))
      .catch(() => setOrder(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const markShipped = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setUpdating(true);
    let txHash: string | undefined;

    try {
      if (order.paymentMode === "onchain") {
        txHash = await executeEscrowActionOnChain({
          action: "SHIPPED",
          orderIdOrKey: order.onChainOrderId || order.id,
          isConnected,
          chainId,
          switchChainAsync,
          writeContractAsync,
          publicClient,
        });
      }

      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          escrowStatus: "SHIPPED",
          txHash,
          trackingId: trackingId.trim() || undefined,
          shippingCarrier: carrier.trim() || undefined,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed to update shipment");
      toast.success("Order marked as shipped!");
      loadOrder();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not mark shipped");
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return <div className="max-w-4xl mx-auto py-8 card h-48 animate-pulse bg-neutral-100" />;
  }

  if (!order) {
    return (
      <div className="max-w-xl mx-auto py-10 card p-8 text-center space-y-3">
        <h1 className="text-xl font-bold text-neutral-900">Order not found</h1>
        <Link href="/seller/orders" className="btn btn-primary">Back to Seller Orders</Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-6 space-y-6">
      <Link href="/seller/orders" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={15} /> Back to Seller Orders
      </Link>

      <div className="card p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-bold text-neutral-400">{order.id}</p>
            <h1 className="text-2xl font-extrabold text-neutral-900 mt-1">{order.productTitle}</h1>
          </div>
          <span className="rounded-full bg-blue-50 border border-blue-200 text-blue-700 px-3.5 py-1 text-xs font-bold">
            {order.escrowStatus}
          </span>
        </div>

        <OrderTimeline status={order.escrowStatus} />

        <div className="grid sm:grid-cols-2 gap-4 text-xs bg-neutral-50 rounded-2xl p-4 border border-neutral-200">
          <div>
            <p className="text-neutral-400 font-semibold uppercase">Buyer Wallet</p>
            <p className="font-mono text-neutral-800 mt-0.5 break-all">{order.buyerWallet}</p>
          </div>
          <div>
            <p className="text-neutral-400 font-semibold uppercase">Escrow Amount</p>
            <p className="font-bold text-neutral-900 mt-0.5">
              ₹{order.inrPrice.toLocaleString("en-IN")} ({order.amountPol.toFixed(3)} POL)
            </p>
          </div>
        </div>

        {order.escrowStatus === "FUNDED" ? (
          <form onSubmit={markShipped} className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5 space-y-3">
            <h2 className="font-bold text-sm text-neutral-900 flex items-center gap-2">
              <Truck size={16} className="text-blue-600" /> Update Shipment &amp; Mark as Shipped
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                className="field"
                placeholder="Tracking ID (e.g. TRK-902145)"
                value={trackingId}
                onChange={(e) => setTrackingId(e.target.value)}
              />
              <input
                className="field"
                placeholder="Courier / Carrier"
                value={carrier}
                onChange={(e) => setCarrier(e.target.value)}
              />
            </div>
            <button type="submit" disabled={updating} className="btn btn-primary bg-blue-600 hover:bg-blue-700 text-xs disabled:opacity-60">
              {updating ? "Updating..." : "Mark Order as Shipped"}
            </button>
          </form>
        ) : (
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-600 flex items-center gap-2">
            <Lock size={14} className="text-neutral-500 shrink-0" />
            <span>
              Escrow release is controlled exclusively by the buyer upon delivery confirmation. Sellers cannot release
              escrow funds independently.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

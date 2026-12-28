"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { OrderRecord, SessionUser } from "@/lib/types";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, Truck } from "lucide-react";

export default function SellerShipmentsPage() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [trackingMap, setTrackingMap] = useState<Record<string, string>>({});

  const loadShipments = () => {
    Promise.all([
      fetchJsonWithWakeup<{ user?: SessionUser | null }>("/api/auth/session"),
      fetchJsonWithWakeup<{ orders?: OrderRecord[] }>("/api/orders"),
    ])
      .then(([sData, oData]) => {
        const u = sData.user;
        if (!u) return;
        const all = oData.orders || [];
        setOrders(
          u.role === "admin"
            ? all
            : all.filter((o) => o.sellerWallet.toLowerCase() === u.walletAddress.toLowerCase())
        );
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadShipments();
  }, []);

  const shipNow = async (order: OrderRecord) => {
    const trackingId = trackingMap[order.id]?.trim();
    const res = await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        escrowStatus: "SHIPPED",
        trackingId: trackingId || `TRK-${order.id.slice(-4).toUpperCase()}`,
        shippingCarrier: "TrustCart Express",
      }),
    });
    if (!res.ok) {
      toast.error("Failed to mark shipped");
      return;
    }
    toast.success(`Order ${order.id} marked as shipped`);
    loadShipments();
  };

  if (loading) {
    return <div className="max-w-5xl mx-auto py-8 card h-48 animate-pulse bg-neutral-100" />;
  }

  return (
    <div className="max-w-5xl mx-auto py-6 space-y-6">
      <Link href="/seller/dashboard" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={15} /> Back to Seller Dashboard
      </Link>

      <div>
        <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Fulfillment</p>
        <h1 className="text-3xl font-extrabold text-neutral-900 mt-1">Shipments &amp; Tracking</h1>
      </div>

      {orders.length === 0 ? (
        <div className="card p-10 text-center text-sm text-neutral-500">No shipments to manage yet.</div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <div key={o.id} className="card p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-bold text-neutral-400">{o.id} · {o.escrowStatus}</p>
                <p className="font-bold text-neutral-900 mt-0.5">{o.productTitle}</p>
                <p className="text-xs text-neutral-500">₹{o.inrPrice.toLocaleString("en-IN")} ({o.amountPol.toFixed(3)} POL)</p>
              </div>

              {o.escrowStatus === "FUNDED" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    className="field !w-44 !py-2 text-xs"
                    placeholder="Tracking ID"
                    value={trackingMap[o.id] || ""}
                    onChange={(e) => setTrackingMap((p) => ({ ...p, [o.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    onClick={() => shipNow(o)}
                    className="btn btn-primary bg-blue-600 hover:bg-blue-700 !py-2 !px-4 text-xs"
                  >
                    <Truck size={14} /> Mark Shipped
                  </button>
                </div>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 size={14} /> {o.escrowStatus === "DELIVERED" ? "Delivered & Released" : "Dispatched"}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

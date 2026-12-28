"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { OrderRecord, SessionUser } from "@/lib/types";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { ArrowLeft, ExternalLink, Package, Truck } from "lucide-react";

export default function SellerOrdersPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchJsonWithWakeup<{ user?: SessionUser | null }>("/api/auth/session"),
      fetchJsonWithWakeup<{ orders?: OrderRecord[] }>("/api/orders"),
    ])
      .then(([sData, oData]) => {
        const u = sData.user || null;
        setUser(u);
        if (!u) return;
        const all = oData.orders || [];
        setOrders(
          u.role === "admin"
            ? all
            : all.filter((o) => o.sellerWallet.toLowerCase() === u.walletAddress.toLowerCase())
        );
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="max-w-6xl mx-auto py-8 card h-48 animate-pulse bg-neutral-100" />;
  }

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/seller/dashboard" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
            <ArrowLeft size={15} /> Back to Seller Dashboard
          </Link>
          <h1 className="text-3xl font-extrabold text-neutral-900 mt-2">Seller Orders ({orders.length})</h1>
        </div>
        <Link href="/seller/shipments" className="btn btn-secondary text-xs">
          <Truck size={14} /> Manage Shipments
        </Link>
      </div>

      {!user ? (
        <div className="card p-8 text-center">
          <Link href="/login" className="btn btn-primary">Sign in to view orders</Link>
        </div>
      ) : orders.length === 0 ? (
        <div className="card p-10 text-center text-sm text-neutral-500 space-y-2">
          <Package size={28} className="mx-auto text-neutral-400" />
          <p>No incoming orders yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <div key={o.id} className="card p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-neutral-500">{o.id}</span>
                  <span className="rounded-full bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 font-semibold">
                    {o.escrowStatus}
                  </span>
                  <span className="rounded-full bg-neutral-100 text-neutral-600 px-2.5 py-0.5 font-semibold">
                    {o.paymentMode === "onchain" ? "Polygon Amoy" : "Demo Escrow"}
                  </span>
                </div>
                <p className="font-bold text-neutral-900 mt-1">{o.productTitle}</p>
                <p className="text-xs text-neutral-500">
                  Buyer: {o.buyerWallet.slice(0, 10)}… · ₹{o.inrPrice.toLocaleString("en-IN")} ({o.amountPol.toFixed(3)} POL)
                </p>
              </div>
              <Link href={`/seller/orders/${o.id}`} className="btn btn-primary bg-blue-600 hover:bg-blue-700 !py-2 !px-4 text-xs">
                Manage Order <ExternalLink size={13} />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

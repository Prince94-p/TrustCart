"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { OrderRecord } from "@/lib/types";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, Loader2, ShieldAlert } from "lucide-react";

interface DisputeRow {
  id: string;
  order_id: string;
  product_title: string;
  reason: string;
  description: string;
  status: string;
  resolution_note: string | null;
  created_at: string;
}

const DISPUTE_REASONS = [
  "Product Not Received",
  "Damaged Product",
  "Counterfeit Product",
  "Incorrect Product",
  "Misleading Product Claims",
  "Other",
];

export default function BuyerDisputesPage() {
  const [disputes, setDisputes] = useState<DisputeRow[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [orderId, setOrderId] = useState("");
  const [reason, setReason] = useState(DISPUTE_REASONS[0]);
  const [description, setDescription] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadAll = () => {
    Promise.all([
      fetchJsonWithWakeup<{ disputes?: DisputeRow[] }>("/api/disputes").catch(() => ({ disputes: [] })),
      fetchJsonWithWakeup<{ orders?: OrderRecord[] }>("/api/orders").catch(() => ({ orders: [] })),
    ])
      .then(([dData, oData]) => {
        setDisputes(dData.disputes || []);
        const oList = oData.orders || [];
        setOrders(oList);
        if (oList.length > 0 && !orderId) setOrderId(oList[0].id);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderId || !description.trim()) {
      toast.error("Please select an order and describe the issue.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/disputes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          reason,
          description: description.trim(),
          evidenceUrl: evidenceUrl.trim() || undefined,
          evidenceName: "Buyer Evidence",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to raise dispute");
      toast.success("Dispute submitted for admin review");
      setDescription("");
      setEvidenceUrl("");
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit dispute");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto py-6 space-y-6">
      <Link href="/buyer/dashboard" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={15} /> Back to Buyer Dashboard
      </Link>

      <div>
        <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Buyer Protection</p>
        <h1 className="text-3xl font-extrabold text-neutral-900 mt-1">My Disputes</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Raise a dispute on an active escrow order. Disputes are reviewed manually by TrustCart admins.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-5 card p-6 space-y-4">
          <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
            <ShieldAlert size={18} className="text-amber-600" /> Raise a Dispute
          </h2>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Select Order *</label>
            <select className="field" value={orderId} onChange={(e) => setOrderId(e.target.value)} required>
              {orders.length === 0 && <option value="">No orders found</option>}
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.id} · {o.productTitle} ({o.escrowStatus})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Reason *</label>
            <select className="field" value={reason} onChange={(e) => setReason(e.target.value)}>
              {DISPUTE_REASONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Description *</label>
            <textarea
              rows={3}
              required
              className="field"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what went wrong with this order..."
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Evidence URL (optional)</label>
            <input
              type="url"
              className="field"
              value={evidenceUrl}
              onChange={(e) => setEvidenceUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <button
            type="submit"
            disabled={submitting || orders.length === 0}
            className="btn btn-primary bg-neutral-900 hover:bg-neutral-800 w-full disabled:opacity-60"
          >
            {submitting && <Loader2 size={15} className="animate-spin" />}
            Submit Dispute
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {loading ? (
            <div className="card h-40 animate-pulse bg-neutral-100" />
          ) : disputes.length > 0 ? (
            disputes.map((d) => (
              <Link key={d.id} href={`/buyer/disputes/${d.id}`} className="card p-5 block hover:border-blue-300 transition">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-neutral-500">{d.id} · Order {d.order_id}</span>
                  <span className="rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-0.5 text-[11px] font-semibold">
                    {d.status}
                  </span>
                </div>
                <p className="font-bold text-neutral-900 mt-1">{d.product_title}</p>
                <p className="text-xs font-semibold text-red-700 mt-0.5">{d.reason}</p>
                <p className="text-sm text-neutral-600 mt-1.5 line-clamp-2">{d.description}</p>
              </Link>
            ))
          ) : (
            <div className="card p-10 text-center text-sm text-neutral-500 space-y-2">
              <AlertTriangle size={24} className="mx-auto text-neutral-400" />
              <p>No disputes raised yet.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

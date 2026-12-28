"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, ShieldAlert } from "lucide-react";

interface AdminDisputeRow {
  id: string;
  order_id: string;
  product_title: string;
  buyer_name?: string;
  reason: string;
  description: string;
  status: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "REJECTED";
  resolution_note: string | null;
  amount_pol: number;
  created_at: string;
}

export default function AdminDisputesPage() {
  const [disputes, setDisputes] = useState<AdminDisputeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const loadDisputes = () => {
    fetchJsonWithWakeup<{ disputes?: AdminDisputeRow[] }>("/api/disputes")
      .then((d) => setDisputes(d.disputes || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDisputes();
  }, []);

  const updateDispute = async (
    id: string,
    status: AdminDisputeRow["status"],
    refundOrder = false
  ) => {
    const res = await fetch(`/api/disputes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        resolutionNote: notes[id] || undefined,
        refundOrder,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || "Failed to update dispute");
      return;
    }
    toast.success(`Dispute ${id} updated to ${status}`);
    loadDisputes();
  };

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-6">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={15} /> Back to Admin Console
      </Link>

      <div>
        <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Admin Resolution</p>
        <h1 className="text-3xl font-extrabold text-neutral-900 mt-1 flex items-center gap-2">
          <ShieldAlert size={26} className="text-amber-600" /> Escrow Disputes ({disputes.length})
        </h1>
      </div>

      {loading ? (
        <div className="card h-48 animate-pulse bg-neutral-100" />
      ) : disputes.length === 0 ? (
        <div className="card p-10 text-center text-sm text-neutral-500">No disputes filed.</div>
      ) : (
        <div className="space-y-4">
          {disputes.map((d) => (
            <div key={d.id} className="card p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-neutral-500">
                  {d.id} · Order {d.order_id} · {d.amount_pol.toFixed(3)} POL
                </span>
                <span className="rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-3 py-0.5 text-xs font-semibold">
                  {d.status}
                </span>
              </div>
              <p className="font-bold text-lg text-neutral-900">{d.product_title}</p>
              <p className="text-xs font-semibold text-red-700">
                Reason: {d.reason} {d.buyer_name ? `· Buyer: ${d.buyer_name}` : ""}
              </p>
              <p className="text-sm text-neutral-600">{d.description}</p>

              <div className="pt-2 flex flex-wrap items-center gap-2">
                <input
                  className="field !w-72 !py-2 text-xs"
                  placeholder="Admin resolution note..."
                  value={notes[d.id] ?? d.resolution_note ?? ""}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [d.id]: e.target.value }))}
                />
                <button
                  type="button"
                  onClick={() => updateDispute(d.id, "UNDER_REVIEW")}
                  className="btn btn-secondary !py-2 !px-3 text-xs"
                >
                  Mark Under Review
                </button>
                <button
                  type="button"
                  onClick={() => updateDispute(d.id, "RESOLVED", true)}
                  className="btn btn-primary bg-emerald-600 hover:bg-emerald-700 !py-2 !px-3 text-xs"
                >
                  <CheckCircle2 size={13} /> Resolve &amp; Refund
                </button>
                <button
                  type="button"
                  onClick={() => updateDispute(d.id, "REJECTED")}
                  className="btn btn-secondary !py-2 !px-3 text-xs text-red-600"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

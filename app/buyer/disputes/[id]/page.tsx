"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { ArrowLeft, ExternalLink } from "lucide-react";

interface DisputeDetail {
  id: string;
  order_id: string;
  product_title: string;
  reason: string;
  description: string;
  status: string;
  resolution_note: string | null;
  created_at: string;
  updated_at: string;
}

interface EvidenceItem {
  id: string;
  file_name: string;
  evidence_url: string;
  created_at: string;
}

export default function BuyerDisputeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [dispute, setDispute] = useState<DisputeDetail | null>(null);
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchJsonWithWakeup<{ dispute?: DisputeDetail; evidence?: EvidenceItem[] }>(
      `/api/disputes/${encodeURIComponent(id)}`
    )
      .then((d) => {
        setDispute(d.dispute || null);
        setEvidence(d.evidence || []);
      })
      .catch(() => setDispute(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="max-w-3xl mx-auto py-8 card h-48 animate-pulse bg-neutral-100" />;
  }

  if (!dispute) {
    return (
      <div className="max-w-xl mx-auto py-10 card p-8 text-center space-y-3">
        <h1 className="text-xl font-bold text-neutral-900">Dispute not found</h1>
        <Link href="/buyer/disputes" className="btn btn-primary">Back to Disputes</Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-6 space-y-6">
      <Link href="/buyer/disputes" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={15} /> Back to My Disputes
      </Link>

      <div className="card p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold text-neutral-500">{dispute.id} · Order {dispute.order_id}</span>
          <span className="rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-3 py-1 text-xs font-semibold">
            {dispute.status}
          </span>
        </div>

        <h1 className="text-2xl font-extrabold text-neutral-900">{dispute.product_title}</h1>
        <p className="text-sm font-semibold text-red-700">Reason: {dispute.reason}</p>
        <p className="text-sm text-neutral-600 leading-relaxed">{dispute.description}</p>

        {dispute.resolution_note && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900">
            <p className="font-bold text-xs uppercase tracking-wider">Admin Resolution</p>
            <p className="mt-1">{dispute.resolution_note}</p>
          </div>
        )}

        {evidence.length > 0 && (
          <div className="pt-2 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">Submitted Evidence</p>
            {evidence.map((ev) => (
              <a
                key={ev.id}
                href={ev.evidence_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
              >
                {ev.file_name} <ExternalLink size={12} />
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

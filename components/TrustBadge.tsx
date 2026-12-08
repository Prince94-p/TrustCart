"use client";

import { ProductRecord } from "@/lib/types";

const badgeStyles: Record<ProductRecord["trustStatus"], string> = {
  verified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  partial: "bg-amber-50 text-amber-700 border-amber-200",
  unverified: "bg-slate-100 text-slate-600 border-slate-200",
  revoked: "bg-red-50 text-red-700 border-red-200",
  expired: "bg-orange-50 text-orange-700 border-orange-200",
};

const badgeLabels: Record<ProductRecord["trustStatus"], string> = {
  verified: "✓ Verified",
  partial: "⚠ Partial",
  unverified: "Unverified",
  revoked: "✗ Revoked",
  expired: "Expired",
};

export default function TrustBadge({ status }: { status: ProductRecord["trustStatus"] }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeStyles[status]}`}>
      {badgeLabels[status]}
    </span>
  );
}

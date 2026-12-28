"use client";

import { Loader2, ShieldCheck } from "lucide-react";

export default function PaymentProcessingPage() {
  return (
    <div className="max-w-md mx-auto py-16">
      <div className="card p-8 text-center space-y-4">
        <Loader2 size={36} className="mx-auto animate-spin text-blue-600" />
        <h1 className="text-xl font-extrabold text-neutral-900">Processing Escrow Payment</h1>
        <p className="text-sm text-neutral-600">
          Verifying transaction status on Polygon Amoy Testnet… Please do not close this window.
        </p>
        <p className="text-xs text-neutral-400 inline-flex items-center gap-1.5">
          <ShieldCheck size={13} className="text-emerald-600" /> 0.05 POL testnet safety cap enforced
        </p>
      </div>
    </div>
  );
}

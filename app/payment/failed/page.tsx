"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, XCircle } from "lucide-react";

function PaymentFailedContent() {
  const params = useSearchParams();
  const reason = params.get("reason") || "The escrow payment could not be completed.";

  return (
    <div className="max-w-md mx-auto py-14">
      <div className="card p-8 text-center space-y-4">
        <span className="mx-auto h-14 w-14 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
          <XCircle size={30} />
        </span>
        <h1 className="text-2xl font-extrabold text-neutral-900">Payment Failed</h1>
        <p className="text-sm text-neutral-600">{reason}</p>
        <div className="pt-2 flex flex-col gap-2.5">
          <Link href="/checkout" className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full">
            <ArrowLeft size={15} /> Try Checkout Again
          </Link>
          <Link href="/marketplace" className="btn btn-secondary w-full">
            Back to Marketplace
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function PaymentFailedPage() {
  return (
    <Suspense fallback={<div className="max-w-md mx-auto py-14 card p-8 animate-pulse h-56" />}>
      <PaymentFailedContent />
    </Suspense>
  );
}

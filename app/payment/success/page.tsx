"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";

function PaymentSuccessContent() {
  const params = useSearchParams();
  const orderId = params.get("orderId");

  return (
    <div className="max-w-md mx-auto py-14">
      <div className="card p-8 text-center space-y-4">
        <span className="mx-auto h-14 w-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
          <CheckCircle2 size={30} />
        </span>
        <h1 className="text-2xl font-extrabold text-neutral-900">Escrow Funded!</h1>
        <p className="text-sm text-neutral-600">
          Your order has been created and funds are safely locked in escrow until you confirm delivery.
        </p>
        <div className="pt-2 flex flex-col gap-2.5">
          {orderId && (
            <Link href={`/orders/${orderId}`} className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full">
              Track Order ({orderId}) <ArrowRight size={15} />
            </Link>
          )}
          <Link href="/buyer/dashboard" className="btn btn-secondary w-full">
            Go to Buyer Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<div className="max-w-md mx-auto py-14 card p-8 animate-pulse h-56" />}>
      <PaymentSuccessContent />
    </Suspense>
  );
}

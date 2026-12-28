"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";

function VerifyEmailContent() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [status, setStatus] = useState<"verifying" | "success" | "error">("verifying");
  const [message, setMessage] = useState("Verifying your email address...");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Missing verification token.");
      return;
    }

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Verification failed");
        setStatus("success");
        setMessage(data.message || "Email verified successfully!");
      })
      .catch((err) => {
        setStatus("error");
        setMessage(err instanceof Error ? err.message : "Verification failed");
      });
  }, [token]);

  return (
    <div className="max-w-md mx-auto py-12">
      <div className="card p-8 text-center space-y-4">
        {status === "verifying" && <Loader2 size={32} className="mx-auto animate-spin text-blue-600" />}
        {status === "success" && <CheckCircle2 size={34} className="mx-auto text-emerald-600" />}
        {status === "error" && <XCircle size={34} className="mx-auto text-red-600" />}

        <h1 className="text-xl font-extrabold text-neutral-900">
          {status === "verifying" ? "Verifying Email" : status === "success" ? "Email Verified" : "Verification Failed"}
        </h1>
        <p className="text-sm text-neutral-600">{message}</p>

        <div className="pt-2 flex justify-center gap-3">
          <Link href="/marketplace" className="btn btn-primary bg-blue-600 hover:bg-blue-700">
            Go to Marketplace
          </Link>
          <Link href="/login" className="btn btn-secondary">
            Login
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="max-w-md mx-auto py-12 card p-8 animate-pulse h-48" />}>
      <VerifyEmailContent />
    </Suspense>
  );
}

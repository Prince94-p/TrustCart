"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, KeyRound, Loader2 } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoResetPath, setDemoResetPath] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to request reset");
      setDemoResetPath(data.demoResetPath || null);
      toast.success(data.message || "Reset instructions generated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Request failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-10 space-y-6">
      <Link href="/login" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={15} /> Back to Login
      </Link>

      <div className="card p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <KeyRound size={20} />
          </span>
          <div>
            <h1 className="text-xl font-extrabold text-neutral-900">Forgot Password</h1>
            <p className="text-xs text-neutral-500">Enter your email to generate a reset token.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Email Address *</label>
            <input
              type="email"
              className="field"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full disabled:opacity-60">
            {submitting && <Loader2 size={16} className="animate-spin" />}
            Request Password Reset
          </button>
        </form>

        {demoResetPath && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-2">
            <p className="font-semibold">Demo Environment Reset Link (no SMTP configured):</p>
            <Link href={demoResetPath} className="inline-block font-mono underline break-all text-blue-700">
              {demoResetPath}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, KeyRound, Loader2 } from "lucide-react";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reset failed");
      setDone(true);
      toast.success("Password updated!");
      setTimeout(() => router.push("/login"), 1200);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-10">
      <div className="card p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <KeyRound size={20} />
          </span>
          <div>
            <h1 className="text-xl font-extrabold text-neutral-900">Reset Password</h1>
            <p className="text-xs text-neutral-500">Choose a new password for your account.</p>
          </div>
        </div>

        {done ? (
          <div className="text-center py-6 space-y-3">
            <CheckCircle2 size={32} className="mx-auto text-emerald-600" />
            <p className="text-sm font-semibold text-neutral-800">Password updated. Redirecting to login…</p>
            <Link href="/login" className="btn btn-primary">Go to Login</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">New Password (min 8 chars) *</label>
              <input type="password" className="field" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Confirm Password *</label>
              <input type="password" className="field" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
            <button type="submit" disabled={submitting || !token} className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full disabled:opacity-60">
              {submitting && <Loader2 size={16} className="animate-spin" />}
              Update Password
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="max-w-md mx-auto py-10 card p-8 animate-pulse h-64" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}

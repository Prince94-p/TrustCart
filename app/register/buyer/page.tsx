"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Loader2, ShoppingBag } from "lucide-react";

export default function BuyerRegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    mobile: "",
    password: "",
    confirmPassword: "",
    country: "India",
    state: "",
    city: "",
    pincode: "",
    address: "",
    termsAccepted: false,
  });
  const [submitting, setSubmitting] = useState(false);

  const update = (key: string, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    if (!form.termsAccepted) {
      toast.error("Please accept the Terms and Privacy Policy.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "register",
          role: "buyer",
          ...form,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed");
      window.dispatchEvent(new Event("trustcart-auth-change"));
      toast.success("Buyer account created!");
      router.push(data.verificationPath || "/marketplace");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-8 space-y-6">
      <Link href="/register" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={15} /> Back to account selection
      </Link>

      <div className="card p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <ShoppingBag size={20} />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-blue-600">Buyer Registration</p>
            <h1 className="text-2xl font-extrabold text-neutral-900">Create your Buyer Account</h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Full Name *</label>
              <input className="field" required value={form.fullName} onChange={(e) => update("fullName", e.target.value)} placeholder="Ananya Sharma" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Mobile Number *</label>
              <input className="field" required value={form.mobile} onChange={(e) => update("mobile", e.target.value)} placeholder="+91 98765 43210" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Email Address *</label>
            <input type="email" className="field" required value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="you@example.com" />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Password (min 8 chars) *</label>
              <input type="password" className="field" required minLength={8} value={form.password} onChange={(e) => update("password", e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Confirm Password *</label>
              <input type="password" className="field" required minLength={8} value={form.confirmPassword} onChange={(e) => update("confirmPassword", e.target.value)} />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Country *</label>
              <input className="field" required value={form.country} onChange={(e) => update("country", e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">State *</label>
              <input className="field" required value={form.state} onChange={(e) => update("state", e.target.value)} placeholder="Odisha" />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">City *</label>
              <input className="field" required value={form.city} onChange={(e) => update("city", e.target.value)} placeholder="Bhubaneswar" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Pincode *</label>
              <input className="field" required value={form.pincode} onChange={(e) => update("pincode", e.target.value)} placeholder="752050" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Shipping Address *</label>
            <textarea rows={2} className="field" required value={form.address} onChange={(e) => update("address", e.target.value)} placeholder="Street, landmark, apartment..." />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-neutral-600 pt-1">
            <input
              type="checkbox"
              checked={form.termsAccepted}
              onChange={(e) => update("termsAccepted", e.target.checked)}
              className="mt-0.5 rounded border-neutral-300"
            />
            <span>
              I agree to the{" "}
              <Link href="/terms" className="text-blue-600 underline">Terms</Link> and{" "}
              <Link href="/privacy" className="text-blue-600 underline">Privacy Policy</Link>.
            </span>
          </label>

          <button type="submit" disabled={submitting} className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full disabled:opacity-60">
            {submitting && <Loader2 size={16} className="animate-spin" />}
            Create Buyer Account
          </button>
        </form>
      </div>
    </div>
  );
}

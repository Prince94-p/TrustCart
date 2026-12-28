"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PRODUCT_CATEGORIES } from "@/lib/types";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Store } from "lucide-react";

export default function SellerRegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    ownerName: "",
    businessName: "",
    email: "",
    mobile: "",
    password: "",
    confirmPassword: "",
    businessCategory: PRODUCT_CATEGORIES[0],
    businessDescription: "",
    businessAddress: "",
    country: "India",
    state: "",
    city: "",
    pincode: "",
    gstin: "",
    registrationDoc: "",
    logoUrl: "",
    walletAddress: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const update = (key: string, value: string) =>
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

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "register",
          role: "seller",
          ...form,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Seller registration failed");
      window.dispatchEvent(new Event("trustcart-auth-change"));
      toast.success("Seller account created!");
      router.push(data.verificationPath || "/seller/dashboard");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Seller registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-8 space-y-6">
      <Link href="/register" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={15} /> Back to account selection
      </Link>

      <div className="card p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Store size={20} />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-600">Seller Registration</p>
            <h1 className="text-2xl font-extrabold text-neutral-900">Create your Seller Storefront</h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Owner Name *</label>
              <input className="field" required value={form.ownerName} onChange={(e) => update("ownerName", e.target.value)} placeholder="Meera Devi" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Business / Shop Name *</label>
              <input className="field" required value={form.businessName} onChange={(e) => update("businessName", e.target.value)} placeholder="Dharti Farms" />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Email Address *</label>
              <input type="email" className="field" required value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="shop@example.com" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Mobile Number *</label>
              <input className="field" required value={form.mobile} onChange={(e) => update("mobile", e.target.value)} placeholder="+91 98765 43210" />
            </div>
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
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Business Category *</label>
              <select className="field" value={form.businessCategory} onChange={(e) => update("businessCategory", e.target.value)}>
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">GSTIN (optional)</label>
              <input className="field" value={form.gstin} onChange={(e) => update("gstin", e.target.value)} placeholder="21ABCDE1234F1Z5" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Business Description *</label>
            <textarea rows={2} className="field" required value={form.businessDescription} onChange={(e) => update("businessDescription", e.target.value)} placeholder="Tell buyers about your craft, farm, or certifications..." />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Business Address *</label>
            <input className="field" required value={form.businessAddress} onChange={(e) => update("businessAddress", e.target.value)} placeholder="Plot 14, Artisan Cluster" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">City *</label>
              <input className="field" required value={form.city} onChange={(e) => update("city", e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">State *</label>
              <input className="field" required value={form.state} onChange={(e) => update("state", e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Pincode *</label>
              <input className="field" required value={form.pincode} onChange={(e) => update("pincode", e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Country *</label>
              <input className="field" required value={form.country} onChange={(e) => update("country", e.target.value)} />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Wallet Address (optional)</label>
              <input className="field font-mono text-xs" value={form.walletAddress} onChange={(e) => update("walletAddress", e.target.value)} placeholder="0x..." />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Shop Logo URL (optional)</label>
              <input className="field" value={form.logoUrl} onChange={(e) => update("logoUrl", e.target.value)} placeholder="https://..." />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn btn-primary bg-neutral-900 hover:bg-neutral-800 w-full disabled:opacity-60">
            {submitting && <Loader2 size={16} className="animate-spin" />}
            Create Seller Account
          </button>
        </form>
      </div>
    </div>
  );
}

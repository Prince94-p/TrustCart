"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAccount, useDisconnect } from "wagmi";
import { SessionUser } from "@/lib/types";
import { toast } from "sonner";
import { Lock, Plus, Save, Store, Trash2, User, Wallet } from "lucide-react";

interface WalletRow {
  id: string;
  wallet_address: string;
  chain_id: number;
}

export default function ProfilePage() {
  const { address: metamaskAddr, isConnected } = useAccount();
  const { disconnect } = useDisconnect();

  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [shopName, setShopName] = useState("");
  const [location, setLocation] = useState("");
  const [shopDesc, setShopDesc] = useState("");
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [newWallet, setNewWallet] = useState("");

  const loadProfile = async () => {
    try {
      const sRes = await fetch("/api/auth/session");
      const sData = await sRes.json();
      if (!sData.user) {
        setSessionUser(null);
        return;
      }
      setSessionUser(sData.user);
      const res = await fetch("/api/profile");
      const d = await res.json();
      if (d.user) {
        setDisplayName(d.user.display_name || sData.user.displayName || "");
        setEmail(d.user.email || "");
        setPhone(d.user.phone || "");
        setBio(d.user.bio || "");
      }
      if (d.sellerProfile) {
        setShopName(d.sellerProfile.shop_name || "");
        setLocation(d.sellerProfile.location || "");
        setShopDesc(d.sellerProfile.description || "");
      }
      setWallets(d.wallets || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  if (loading) {
    return <div className="max-w-4xl mx-auto card p-10 text-center text-neutral-500">Loading profile...</div>;
  }

  if (!sessionUser) {
    return (
      <div className="max-w-lg mx-auto card p-10 text-center mt-10">
        <span className="mx-auto h-12 w-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
          <Lock size={22} />
        </span>
        <h1 className="text-2xl font-extrabold text-neutral-900">Sign in to edit your Profile</h1>
        <p className="text-sm text-neutral-500 mt-2">
          Log in or register on TrustCart to update your personal details, shop info, and connected wallets.
        </p>
        <Link href="/login" className="btn btn-primary bg-blue-600 hover:bg-blue-700 mt-6">
          Go to Login / Register
        </Link>
      </div>
    );
  }

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          email,
          phone,
          bio,
          ...(sessionUser.role === "seller" ? { shopName, location, description: shopDesc } : {}),
        }),
      });
      if (!res.ok) throw new Error("Failed to save profile");
      window.dispatchEvent(new Event("trustcart-auth-change"));
      toast.success("Profile updated");
      loadProfile();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const addWallet = async (addr: string) => {
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addWalletAddress: addr }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || "Invalid wallet address");
      return;
    }
    setNewWallet("");
    window.dispatchEvent(new Event("trustcart-auth-change"));
    toast.success("Wallet added to profile");
    loadProfile();
  };

  const removeWallet = async (walletId: string) => {
    await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ removeWalletId: walletId }),
    });
    toast.info("Wallet removed");
    loadProfile();
  };

  const walletSet = new Set([
    sessionUser.walletAddress.toLowerCase(),
    ...wallets.map((w) => w.wallet_address.toLowerCase()),
  ]);

  return (
    <div className="max-w-4xl mx-auto py-4 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Account Profile</p>
          <h1 className="text-3xl font-extrabold text-neutral-900 mt-1">{displayName || sessionUser.displayName}</h1>
          <p className="text-xs font-mono text-neutral-500 mt-1">
            {sessionUser.role.toUpperCase()} · {sessionUser.did}
          </p>
        </div>
        <Link
          href={sessionUser.role === "seller" ? "/seller/dashboard" : sessionUser.role === "admin" ? "/admin" : "/buyer/dashboard"}
          className="btn btn-secondary text-xs"
        >
          {sessionUser.role === "seller" ? "Seller Dashboard" : sessionUser.role === "admin" ? "Admin Console" : "My Orders"} →
        </Link>
      </div>

      <form onSubmit={saveProfile} className="card p-6 space-y-5">
        <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
          <User size={18} className="text-blue-600" /> Personal Information
        </h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block text-xs font-semibold text-neutral-700">
            Full Name / Display Name
            <input className="field mt-1.5" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </label>
          <label className="block text-xs font-semibold text-neutral-700">
            Email Address
            <input type="email" className="field mt-1.5" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </label>
          <label className="block text-xs font-semibold text-neutral-700">
            Phone Number
            <input className="field mt-1.5" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 90000 00000" />
          </label>
          <label className="block text-xs font-semibold text-neutral-700">
            Bio / Note
            <input className="field mt-1.5" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Independent buyer / artisan..." />
          </label>
        </div>

        {sessionUser.role === "seller" && (
          <div className="pt-4 border-t border-neutral-200 space-y-4">
            <h3 className="font-bold text-base text-neutral-900 flex items-center gap-2">
              <Store size={17} className="text-blue-600" /> Seller Shop Details
            </h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block text-xs font-semibold text-neutral-700">
                Shop Name
                <input className="field mt-1.5" value={shopName} onChange={(e) => setShopName(e.target.value)} />
              </label>
              <label className="block text-xs font-semibold text-neutral-700">
                Location
                <input className="field mt-1.5" value={location} onChange={(e) => setLocation(e.target.value)} />
              </label>
            </div>
            <label className="block text-xs font-semibold text-neutral-700">
              Shop Description
              <textarea className="field mt-1.5" rows={2} value={shopDesc} onChange={(e) => setShopDesc(e.target.value)} />
            </label>
          </div>
        )}

        <button type="submit" disabled={saving} className="btn btn-primary bg-blue-600 hover:bg-blue-700">
          <Save size={15} /> {saving ? "Saving..." : "Save Profile Changes"}
        </button>
      </form>

      {/* Multi-Wallet Section */}
      <section className="card p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
            <Wallet size={18} className="text-blue-600" /> Connected Wallets
          </h2>
          {isConnected && (
            <button
              onClick={() => {
                disconnect();
                toast.info("MetaMask disconnected");
              }}
              className="text-xs font-semibold text-red-600 hover:underline"
            >
              Disconnect MetaMask
            </button>
          )}
        </div>

        <div className="space-y-2">
          {wallets.map((w) => (
            <div key={w.id} className="rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="font-mono text-neutral-800 truncate">{w.wallet_address}</span>
              {wallets.length > 1 && (
                <button onClick={() => removeWallet(w.id)} className="text-red-600 hover:text-red-700">
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            value={newWallet}
            onChange={(e) => setNewWallet(e.target.value)}
            placeholder="Add new EVM wallet (0x...)"
            className="field flex-1 min-w-[220px]"
          />
          <button onClick={() => addWallet(newWallet)} className="btn btn-secondary text-xs !py-2">
            <Plus size={14} /> Add Wallet
          </button>
          {isConnected && metamaskAddr && !walletSet.has(metamaskAddr.toLowerCase()) && (
            <button onClick={() => addWallet(metamaskAddr)} className="btn btn-primary bg-blue-600 text-xs !py-2">
              Link MetaMask ({metamaskAddr.slice(0, 6)}...)
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

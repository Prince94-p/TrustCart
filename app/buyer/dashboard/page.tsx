"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccount, useChainId, useDisconnect, usePublicClient, useSwitchChain, useWriteContract } from "wagmi";
import { AMOY_CHAIN_ID } from "@/lib/wagmi";
import { executeEscrowActionOnChain } from "@/lib/onchainClient";
import { OrderRecord, ProductRecord, SessionUser } from "@/lib/types";
import ProductCard from "@/components/ProductCard";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Heart,
  LayoutDashboard,
  Lock,
  LogOut,
  PackageCheck,
  Plus,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";

interface WalletRow {
  id: string;
  wallet_address: string;
  chain_id: number;
  last_siwe_at: string | null;
}

type BuyerTab = "overview" | "orders" | "wishlist" | "escrow" | "wallets";

export default function BuyerDashboardPage() {
  const router = useRouter();
  const { address: metamaskAddr, isConnected } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient({ chainId: AMOY_CHAIN_ID });
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const { disconnect } = useDisconnect();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [wishlist, setWishlist] = useState<ProductRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<BuyerTab>("overview");
  const [displayName, setDisplayName] = useState("");
  const [newWallet, setNewWallet] = useState("");
  const [confirmOrder, setConfirmOrder] = useState<OrderRecord | null>(null);
  const [confirming, setConfirming] = useState(false);

  const loadData = async () => {
    try {
      const sData = await fetchJsonWithWakeup<{ user?: SessionUser | null }>("/api/auth/session");
      if (!sData.user) {
        setUser(null);
        setLoading(false);
        return;
      }
      setUser(sData.user);
      setDisplayName(sData.user.displayName || "");

      const [pData, oData, wData] = await Promise.all([
        fetchJsonWithWakeup<{ wallets?: WalletRow[] }>("/api/profile").catch(() => ({ wallets: [] })),
        fetchJsonWithWakeup<{ orders?: OrderRecord[] }>("/api/orders").catch(() => ({ orders: [] })),
        fetchJsonWithWakeup<{ products?: ProductRecord[] }>("/api/wishlist?full=true").catch(() => ({ products: [] })),
      ]);
      setWallets(pData.wallets || []);
      setOrders(oData.orders || []);
      setWishlist(wData.products || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) {
    return <div className="max-w-7xl mx-auto card p-10 text-center text-neutral-500">Loading buyer dashboard...</div>;
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto card p-10 text-center mt-10">
        <span className="mx-auto h-12 w-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
          <Lock size={22} />
        </span>
        <h1 className="text-2xl font-extrabold text-neutral-900">Sign in to view your Buyer Dashboard</h1>
        <p className="text-sm text-neutral-500 mt-2">
          Log in or register on TrustCart to manage your orders, wishlist, escrow, and connected wallets.
        </p>
        <Link href="/login" className="btn btn-primary bg-blue-600 hover:bg-blue-700 mt-6">
          Go to Login / Register
        </Link>
      </div>
    );
  }

  const walletSet = new Set([
    user.walletAddress.toLowerCase(),
    ...wallets.map((w) => w.wallet_address.toLowerCase()),
  ]);
  const myOrders = orders.filter((o) => walletSet.has(o.buyerWallet.toLowerCase()));
  const pendingDeliveries = myOrders.filter((o) => o.escrowStatus === "SHIPPED");
  const activeEscrow = myOrders.filter((o) => o.escrowStatus === "FUNDED" || o.escrowStatus === "SHIPPED");
  const completedOrders = myOrders.filter((o) => o.escrowStatus === "DELIVERED");
  const totalSpendingInr = myOrders.reduce((sum, o) => sum + o.inrPrice, 0);

  const saveName = async () => {
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName }),
    });
    if (res.ok) {
      toast.success("Profile name updated");
      window.dispatchEvent(new Event("trustcart-auth-change"));
      loadData();
    }
  };

  const addWallet = async (addrToAdd: string) => {
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addWalletAddress: addrToAdd }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || "Failed to link wallet");
      return;
    }
    toast.success("Wallet linked to your profile");
    setNewWallet("");
    window.dispatchEvent(new Event("trustcart-auth-change"));
    loadData();
  };

  const removeWallet = async (walletId: string) => {
    await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ removeWalletId: walletId }),
    });
    toast.info("Wallet removed from profile");
    loadData();
  };

  const handleConfirmDelivery = async () => {
    if (!confirmOrder) return;
    setConfirming(true);
    let txHash: string | undefined;

    try {
      if (confirmOrder.paymentMode === "onchain") {
        txHash = await executeEscrowActionOnChain({
          action: "DELIVERED",
          orderIdOrKey: confirmOrder.onChainOrderId || confirmOrder.id,
          isConnected,
          chainId,
          switchChainAsync,
          writeContractAsync,
          publicClient,
        });
      }

      const res = await fetch(`/api/orders/${confirmOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ escrowStatus: "DELIVERED", txHash }),
      });
      if (!res.ok) {
        toast.error("Failed to confirm delivery");
        return;
      }
      toast.success("Delivery confirmed · Escrow released");
      setConfirmOrder(null);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Wallet confirmation rejected");
    } finally {
      setConfirming(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/session", { method: "DELETE" });
    window.dispatchEvent(new Event("trustcart-auth-change"));
    router.push("/");
  };

  const sidebarItems = [
    { id: "overview" as const, label: "Overview", icon: LayoutDashboard },
    { id: "orders" as const, label: "My Orders", icon: PackageCheck },
    { id: "wishlist" as const, label: "Wishlist", icon: Heart },
    { id: "escrow" as const, label: "My Escrow", icon: Lock },
    { id: "wallets" as const, label: "Wallets & Name", icon: Wallet },
  ];

  const displayedOrders = activeTab === "escrow" ? activeEscrow : myOrders;

  return (
    <div className="max-w-7xl mx-auto py-4">
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 card p-4 space-y-1.5">
          <div className="px-3 py-2 border-b border-neutral-200 mb-2">
            <p className="text-[11px] font-bold uppercase tracking-widest text-blue-600">Buyer Workspace</p>
            <p className="font-bold text-sm text-neutral-900 truncate mt-0.5">{user.displayName}</p>
          </div>

          {sidebarItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                activeTab === item.id
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
              }`}
            >
              <item.icon size={15} /> {item.label}
            </button>
          ))}

          <div className="pt-2 mt-2 border-t border-neutral-200 space-y-1">
            <Link href="/marketplace" className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-neutral-600 hover:bg-neutral-100">
              <ShoppingBag size={15} /> Marketplace
            </Link>
            <Link href="/cart" className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-neutral-600 hover:bg-neutral-100">
              <ShoppingCart size={15} /> Cart
            </Link>
            <Link href="/buyer/disputes" className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-neutral-600 hover:bg-neutral-100">
              <AlertTriangle size={15} /> My Disputes
            </Link>
            <Link href="/wallet" className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-neutral-600 hover:bg-neutral-100">
              <Wallet size={15} /> My Wallet
            </Link>
            <Link href="/profile" className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-neutral-600 hover:bg-neutral-100">
              <User size={15} /> Profile &amp; Settings
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50"
            >
              <LogOut size={15} /> Logout
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="lg:col-span-9 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900">Welcome, {user.displayName}</h1>
              <p className="text-xs font-mono text-neutral-500 mt-1">Active DID: {user.did}</p>
            </div>
            <Link href="/marketplace" className="btn btn-primary bg-blue-600 hover:bg-blue-700 text-xs">
              Shop Marketplace
            </Link>
          </div>

          {/* 5 KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              ["Total Orders", String(myOrders.length), "text-neutral-900"],
              ["Pending Deliveries", String(pendingDeliveries.length), "text-amber-600"],
              ["Completed", String(completedOrders.length), "text-emerald-600"],
              ["Active Escrow", String(activeEscrow.length), "text-blue-600"],
              ["Total Spending", `₹${totalSpendingInr.toLocaleString("en-IN")}`, "text-neutral-900"],
            ].map(([label, val, cls]) => (
              <div key={label} className="card p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">{label}</p>
                <p className={`text-xl font-extrabold mt-1 ${cls}`}>{val}</p>
              </div>
            ))}
          </div>

          {/* Orders / Escrow Section */}
          {(activeTab === "overview" || activeTab === "orders" || activeTab === "escrow") && (
            <div className="card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
                  <PackageCheck size={18} className="text-blue-600" />
                  {activeTab === "escrow" ? "Active Escrow Orders" : "My Orders & Escrow"} ({displayedOrders.length})
                </h2>
                <Link href="/buyer/disputes" className="text-xs font-semibold text-amber-700 hover:underline">
                  Need help? Raise a Dispute →
                </Link>
              </div>

              {displayedOrders.length > 0 ? (
                <div className="space-y-3">
                  {displayedOrders.map((o) => (
                    <div
                      key={o.id}
                      className="rounded-2xl border border-neutral-200 bg-white p-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-neutral-500">{o.id}</span>
                          <span className="rounded-full bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 font-semibold">
                            {o.escrowStatus}
                          </span>
                          <span className="rounded-full bg-neutral-100 text-neutral-600 px-2.5 py-0.5 font-semibold">
                            {o.paymentMode === "onchain" ? "Polygon Amoy" : "Demo Escrow"}
                          </span>
                        </div>
                        <p className="font-bold text-neutral-900 mt-1">{o.productTitle}</p>
                        <p className="text-xs text-neutral-500">
                          Seller: {o.sellerName} · ₹{o.inrPrice.toLocaleString("en-IN")} ({o.amountPol.toFixed(3)} POL)
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {(o.escrowStatus === "FUNDED" || o.escrowStatus === "SHIPPED") && (
                          <button
                            type="button"
                            onClick={() => setConfirmOrder(o)}
                            className="btn btn-primary bg-emerald-600 hover:bg-emerald-700 !py-2 !px-3.5 text-xs"
                          >
                            <CheckCircle2 size={14} /> Confirm Delivery
                          </button>
                        )}
                        <Link href={`/orders/${o.id}`} className="btn btn-secondary !py-2 !px-3.5 text-xs">
                          Track <ExternalLink size={13} />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-sm text-neutral-500">
                  No orders yet. Explore the marketplace to make your first escrow-protected purchase.
                </div>
              )}
            </div>
          )}

          {/* Wishlist Section */}
          {(activeTab === "overview" || activeTab === "wishlist") && (
            <div className="card p-6 space-y-4">
              <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
                <Heart size={18} className="text-red-500" /> Saved Products ({wishlist.length})
              </h2>
              {wishlist.length > 0 ? (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {wishlist.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-neutral-500">No saved products yet. Click the heart icon on any listing.</p>
              )}
            </div>
          )}

          {/* Wallets & Profile */}
          {(activeTab === "overview" || activeTab === "wallets") && (
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="card p-6 space-y-4">
                <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
                  <User size={18} className="text-blue-600" /> Account Identity
                </h2>
                <div className="flex gap-2">
                  <input
                    className="field"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your display name"
                  />
                  <button onClick={saveName} className="btn btn-secondary shrink-0">
                    Save
                  </button>
                </div>
                <p className="text-xs text-neutral-500 flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-emerald-600" />
                  Disconnecting MetaMask never deletes your email account or purchase history.
                </p>
              </div>

              <div className="card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
                    <Wallet size={18} className="text-blue-600" /> Linked Wallets ({wallets.length})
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
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-mono text-neutral-700 truncate">{w.wallet_address}</span>
                      {wallets.length > 1 && (
                        <button
                          onClick={() => removeWallet(w.id)}
                          className="text-neutral-400 hover:text-red-600"
                          title="Remove wallet"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    className="field font-mono text-xs"
                    placeholder="Link wallet 0x..."
                    value={newWallet}
                    onChange={(e) => setNewWallet(e.target.value)}
                  />
                  <button
                    onClick={() => addWallet(newWallet)}
                    className="btn btn-primary bg-blue-600 hover:bg-blue-700 shrink-0 !px-4"
                  >
                    <Plus size={14} /> Link
                  </button>
                </div>

                {isConnected && metamaskAddr && !walletSet.has(metamaskAddr.toLowerCase()) && (
                  <button
                    onClick={() => addWallet(metamaskAddr)}
                    className="btn btn-secondary w-full text-xs"
                  >
                    + Link Connected MetaMask ({metamaskAddr.slice(0, 8)}…)
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Explicit Delivery Confirmation Dialog */}
      {confirmOrder && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 p-4 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-extrabold text-neutral-900">
                Are you sure you have received this product?
              </h2>
              <button type="button" onClick={() => setConfirmOrder(null)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-neutral-600">
              Confirming delivery for <strong>{confirmOrder.productTitle}</strong> will release{" "}
              <strong>{confirmOrder.amountPol.toFixed(3)} POL</strong> from escrow to {confirmOrder.sellerName}.
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                disabled={confirming}
                onClick={handleConfirmDelivery}
                className="btn btn-primary bg-emerald-600 hover:bg-emerald-700 flex-1 disabled:opacity-60"
              >
                {confirming ? "Confirming..." : "Confirm Delivery"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmOrder(null)}
                className="btn btn-secondary flex-1"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

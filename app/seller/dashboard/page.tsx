"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAccount, useChainId, useDisconnect, usePublicClient, useSwitchChain, useWriteContract } from "wagmi";
import { AMOY_CHAIN_ID } from "@/lib/wagmi";
import { executeEscrowActionOnChain } from "@/lib/onchainClient";
import { OrderRecord, ProductRecord, SessionUser } from "@/lib/types";
import TrustBadge from "@/components/TrustBadge";
import { toast } from "sonner";
import {
  BarChart3,
  CheckCircle2,
  Lock,
  Plus,
  ShieldCheck,
  Store,
  Trash2,
  Truck,
  Wallet,
} from "lucide-react";

interface WalletRow {
  id: string;
  wallet_address: string;
}

export default function SellerDashboardPage() {
  const { address: metamaskAddr, isConnected } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient({ chainId: AMOY_CHAIN_ID });
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const { disconnect } = useDisconnect();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [shopName, setShopName] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [newWallet, setNewWallet] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPrice, setEditPrice] = useState("");

  const loadData = async () => {
    try {
      const sRes = await fetch("/api/auth/session");
      const sData = await sRes.json();
      if (!sData.user) {
        setUser(null);
        setLoading(false);
        return;
      }
      setUser(sData.user);

      const [profRes, pRes, oRes] = await Promise.all([
        fetch("/api/profile"),
        fetch("/api/products?includeDrafts=true"),
        fetch("/api/orders"),
      ]);
      const profData = await profRes.json();
      const pData = await pRes.json();
      const oData = await oRes.json();

      setWallets(profData.wallets || []);
      if (profData.sellerProfile) {
        setShopName(profData.sellerProfile.shop_name || "");
        setLocation(profData.sellerProfile.location || "");
        setDescription(profData.sellerProfile.description || "");
      }
      setProducts(pData.products || []);
      setOrders(oData.orders || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) {
    return <div className="max-w-6xl mx-auto card p-10 text-center text-neutral-500">Loading seller dashboard...</div>;
  }

  if (!user || (user.role !== "seller" && user.role !== "admin")) {
    return (
      <div className="max-w-lg mx-auto card p-10 text-center mt-10">
        <span className="mx-auto h-12 w-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
          <Lock size={22} />
        </span>
        <h1 className="text-2xl font-extrabold text-neutral-900">Seller Sign-In Required</h1>
        <p className="text-sm text-neutral-500 mt-2">
          Log in or register as a Seller on TrustCart to manage your shop, products, credentials, and sales analytics.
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

  const myProducts = products.filter((p) => walletSet.has(p.sellerWallet.toLowerCase()));
  const myOrders = orders.filter((o) => walletSet.has(o.sellerWallet.toLowerCase()));

  const verifiedCount = myProducts.filter((p) => p.trustStatus === "verified").length;
  const partialCount = myProducts.filter((p) => p.trustStatus === "partial").length;
  const flaggedCount = myProducts.length - verifiedCount - partialCount;
  const totalSalesPol = myOrders.reduce((acc, o) => acc + o.amountPol, 0);
  const deliveredPol = myOrders
    .filter((o) => o.escrowStatus === "DELIVERED")
    .reduce((acc, o) => acc + o.amountPol, 0);

  // Build chart data by order or category
  const chartBars = [
    { label: "Funded", count: myOrders.filter((o) => o.escrowStatus === "FUNDED").length, pol: myOrders.filter((o) => o.escrowStatus === "FUNDED").reduce((a, b) => a + b.amountPol, 0), color: "bg-blue-500" },
    { label: "Shipped", count: myOrders.filter((o) => o.escrowStatus === "SHIPPED").length, pol: myOrders.filter((o) => o.escrowStatus === "SHIPPED").reduce((a, b) => a + b.amountPol, 0), color: "bg-amber-500" },
    { label: "Delivered", count: myOrders.filter((o) => o.escrowStatus === "DELIVERED").length, pol: myOrders.filter((o) => o.escrowStatus === "DELIVERED").reduce((a, b) => a + b.amountPol, 0), color: "bg-emerald-500" },
    { label: "Refunded", count: myOrders.filter((o) => o.escrowStatus === "REFUNDED" || o.escrowStatus === "DISPUTED").length, pol: myOrders.filter((o) => o.escrowStatus === "REFUNDED" || o.escrowStatus === "DISPUTED").reduce((a, b) => a + b.amountPol, 0), color: "bg-red-500" },
  ];
  const maxBarPol = Math.max(0.05, ...chartBars.map((b) => b.pol));

  const saveSellerProfile = async () => {
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopName, location, description, displayName: shopName }),
    });
    if (res.ok) {
      toast.success("Seller profile saved");
      window.dispatchEvent(new Event("trustcart-auth-change"));
      loadData();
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
    toast.success("Wallet linked to seller account");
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
    toast.info("Wallet removed");
    loadData();
  };

  const saveEdit = async (id: string) => {
    const res = await fetch(`/api/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: editTitle, pricePol: Number(editPrice) }),
    });
    if (!res.ok) {
      toast.error("Failed to update product");
      return;
    }
    toast.success("Product updated");
    setEditingId(null);
    loadData();
  };

  const deleteProduct = async (id: string) => {
    const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Failed to delete product");
      return;
    }
    toast.success("Product deleted");
    loadData();
  };

  const markShipped = async (order: OrderRecord) => {
    let txHash: string | undefined;

    if (order.paymentMode === "onchain") {
      try {
        txHash = await executeEscrowActionOnChain({
          action: "SHIPPED",
          orderIdOrKey: order.onChainOrderId || order.id,
          isConnected,
          chainId,
          switchChainAsync,
          writeContractAsync,
          publicClient,
        });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Wallet transaction rejected");
        return;
      }
    }

    const res = await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ escrowStatus: "SHIPPED", txHash }),
    });
    if (res.ok) {
      toast.success(`Order ${order.id} marked as SHIPPED`);
      loadData();
    } else {
      toast.error("Failed to update order status");
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-4 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Seller Dashboard</p>
          <h1 className="text-3xl font-extrabold text-neutral-900 mt-1">{shopName || user.displayName}</h1>
          <p className="text-xs font-mono text-neutral-500 mt-1">Seller DID: {user.did}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/seller/credentials" className="btn btn-secondary text-xs">
            <ShieldCheck size={14} /> Manage Credentials
          </Link>
          <Link href="/seller/products/new" className="btn btn-primary bg-blue-600 hover:bg-blue-700 text-xs">
            <Plus size={14} /> Add Product + AI Check
          </Link>
        </div>
      </div>

      {/* Seller Suite Navigation */}
      <nav className="flex flex-wrap gap-2 pb-2 border-b border-neutral-200 text-xs font-semibold">
        {[
          { href: "/seller/dashboard", label: "Overview", active: true },
          { href: "/seller/products", label: "My Products" },
          { href: "/seller/products/new", label: "Add Product" },
          { href: "/seller/orders", label: "Orders" },
          { href: "/seller/shipments", label: "Shipments" },
          { href: "/seller/credentials", label: "Credentials" },
          { href: "/wallet", label: "Wallet" },
          { href: "/profile", label: "Shop Profile" },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`rounded-full px-3.5 py-1.5 border transition ${
              item.active
                ? "bg-neutral-900 text-white border-neutral-900"
                : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {/* Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          ["My Products", String(myProducts.length)],
          ["Verified Products", String(verifiedCount)],
          ["Total Orders", String(myOrders.length)],
          ["Total Sales", `${totalSalesPol.toFixed(3)} POL`],
        ].map(([label, val]) => (
          <div key={label} className="card p-5">
            <p className="text-xs text-neutral-500 font-medium">{label}</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-neutral-900 mt-2">{val}</p>
          </div>
        ))}
      </div>

      {/* Graphical Sales & Verification Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="card p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
              <BarChart3 size={18} className="text-blue-600" /> Sales & Escrow Breakdown
            </h2>
            <span className="text-xs text-neutral-500">Released: {deliveredPol.toFixed(3)} POL</span>
          </div>

          <div className="grid grid-cols-4 gap-4 items-end h-44 pt-4 border-b border-neutral-200 pb-2">
            {chartBars.map((b) => {
              const heightPct = Math.max(8, Math.round((b.pol / maxBarPol) * 100));
              return (
                <div key={b.label} className="flex flex-col items-center justify-end h-full gap-2">
                  <span className="text-[11px] font-mono font-bold text-neutral-700">
                    {b.pol.toFixed(3)}
                  </span>
                  <div className="w-full max-w-[48px] bg-neutral-200/70 rounded-t-xl h-28 flex items-end overflow-hidden">
                    <div
                      className={`w-full ${b.color} rounded-t-xl transition-all duration-500`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-4 gap-4 text-center pt-2 text-xs font-semibold text-neutral-600">
            {chartBars.map((b) => (
              <div key={b.label}>
                <p>{b.label}</p>
                <p className="text-[11px] text-neutral-400 font-normal">{b.count} orders</p>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
              <ShieldCheck size={18} className="text-blue-600" /> Product Verification Health
            </h2>
            <p className="text-xs text-neutral-500 mt-1">
              Visualizes how many of your listings have verified credentials vs pending/revoked claims.
            </p>
          </div>

          <div className="space-y-4 my-6">
            {[
              { label: "Fully Verified", count: verifiedCount, color: "bg-emerald-500" },
              { label: "Partially Verified", count: partialCount, color: "bg-amber-500" },
              { label: "Unverified / Revoked / Expired", count: flaggedCount, color: "bg-red-500" },
            ].map((row) => {
              const pct = myProducts.length ? Math.round((row.count / myProducts.length) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-neutral-700">{row.label}</span>
                    <span className="text-neutral-500">{row.count} ({pct}%)</span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-neutral-200/80 overflow-hidden">
                    <div className={`h-full ${row.color} rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3 text-xs text-blue-900">
            <b>What is Manage Credentials?</b> Your digital proof certificates (Organic, FSSAI, Handloom). Issue or
            attach them so buyers &amp; AI verify your claims.{" "}
            <Link href="/seller/credentials" className="font-bold underline">Open Credentials →</Link>
          </div>
        </section>
      </div>

      {/* Seller Profile & Multi-Wallet Manager */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="card p-6 space-y-3">
          <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
            <Store size={18} className="text-blue-600" /> Seller Profile
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-neutral-700">
              Shop Name
              <input className="field mt-1" value={shopName} onChange={(e) => setShopName(e.target.value)} />
            </label>
            <label className="block text-xs font-semibold text-neutral-700">
              Location
              <input className="field mt-1" value={location} onChange={(e) => setLocation(e.target.value)} />
            </label>
          </div>
          <label className="block text-xs font-semibold text-neutral-700">
            Shop Description
            <textarea className="field mt-1" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
          <button onClick={saveSellerProfile} className="btn btn-primary bg-blue-600 hover:bg-blue-700 text-xs">
            Save Seller Profile
          </button>
        </section>

        <section className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
              <Wallet size={18} className="text-blue-600" /> Seller Payout Wallets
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

          <div className="space-y-2 max-h-32 overflow-y-auto">
            {wallets.map((w) => (
              <div key={w.id} className="rounded-xl border border-neutral-200 bg-white px-3 py-2 flex items-center justify-between gap-2 text-xs">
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
              placeholder="Link new wallet (0x...)"
              className="field flex-1 min-w-[200px]"
            />
            <button onClick={() => addWallet(newWallet)} className="btn btn-secondary text-xs !py-2">
              <Plus size={14} /> Add Wallet
            </button>
            {isConnected && metamaskAddr && !walletSet.has(metamaskAddr.toLowerCase()) && (
              <button onClick={() => addWallet(metamaskAddr)} className="btn btn-primary bg-blue-600 text-xs !py-2">
                Link MetaMask
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Listings Management */}
      <section className="card p-6 overflow-x-auto">
        <h2 className="font-bold text-lg text-neutral-900 mb-4">My Products</h2>
        <table className="w-full text-sm text-left">
          <thead className="text-xs uppercase text-neutral-400 border-b border-neutral-200">
            <tr>
              <th className="py-3 pr-4">Product</th>
              <th className="py-3 pr-4">Price</th>
              <th className="py-3 pr-4">Trust Status</th>
              <th className="py-3 pr-4">AI Summary</th>
              <th className="py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {myProducts.map((p) => (
              <tr key={p.id}>
                <td className="py-3.5 pr-4">
                  {editingId === p.id ? (
                    <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="field !py-1.5" />
                  ) : (
                    <Link href={`/product/${p.id}`} className="font-semibold text-neutral-900 hover:underline">
                      {p.title}
                    </Link>
                  )}
                  <p className="text-xs text-neutral-400">{p.category} · {p.status}</p>
                </td>
                <td className="py-3.5 pr-4">
                  {editingId === p.id ? (
                    <input type="number" step="0.001" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} className="field !py-1.5 w-24" />
                  ) : (
                    <span>{p.pricePol.toFixed(3)} POL</span>
                  )}
                </td>
                <td className="py-3.5 pr-4"><TrustBadge status={p.trustStatus} /></td>
                <td className="py-3.5 pr-4 text-xs text-neutral-600 max-w-xs">{p.latestAiReport?.summary || "No AI report yet"}</td>
                <td className="py-3.5 flex flex-wrap gap-2">
                  {editingId === p.id ? (
                    <>
                      <button onClick={() => saveEdit(p.id)} className="btn btn-primary !py-1 !px-3 text-xs">Save</button>
                      <button onClick={() => setEditingId(null)} className="btn btn-secondary !py-1 !px-3 text-xs">Cancel</button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => { setEditingId(p.id); setEditTitle(p.title); setEditPrice(String(p.pricePol)); }} className="btn btn-secondary !py-1 !px-3 text-xs">Edit</button>
                      <button onClick={() => deleteProduct(p.id)} className="btn btn-secondary text-red-600 border-red-200 hover:bg-red-50 !py-1 !px-3 text-xs"><Trash2 size={12} /> Remove</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Orders */}
      <section className="card p-6 overflow-x-auto">
        <h2 className="font-bold text-lg text-neutral-900 mb-4">Incoming Orders</h2>
        <table className="w-full text-sm text-left">
          <thead className="text-xs uppercase text-neutral-400 border-b border-neutral-200">
            <tr>
              <th className="py-3 pr-4">Order ID</th>
              <th className="py-3 pr-4">Product</th>
              <th className="py-3 pr-4">Amount</th>
              <th className="py-3 pr-4">Status</th>
              <th className="py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {myOrders.map((o) => (
              <tr key={o.id}>
                <td className="py-3.5 pr-4 font-mono text-xs">
                  <Link href={`/orders/${o.id}`} className="text-blue-600 font-bold hover:underline">{o.id}</Link>
                </td>
                <td className="py-3.5 pr-4 font-semibold">{o.productTitle}</td>
                <td className="py-3.5 pr-4">{o.amountPol.toFixed(3)} POL</td>
                <td className="py-3.5 pr-4 font-semibold">{o.escrowStatus}</td>
                <td className="py-3.5">
                  {o.escrowStatus === "FUNDED" ? (
                    <button onClick={() => markShipped(o)} className="btn btn-primary bg-blue-600 hover:bg-blue-700 !py-1.5 !px-3 text-xs">
                      <Truck size={13} /> Mark Shipped
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
                      <CheckCircle2 size={13} /> {o.escrowStatus}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

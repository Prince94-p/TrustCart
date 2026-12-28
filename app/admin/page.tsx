"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAccount, useChainId, usePublicClient, useSwitchChain, useWriteContract } from "wagmi";
import { AMOY_CHAIN_ID, REGISTRY_ABI } from "@/lib/wagmi";
import { getRegistryAddress, toChecksumAddress } from "@/lib/contracts";
import { anchorCredentialOnChain, revokeCredentialOnChainIfRecorded } from "@/lib/onchainClient";
import { CredentialRecord, OrderRecord, ProductRecord, SessionUser } from "@/lib/types";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  Fingerprint,
  LayoutDashboard,
  Lock,
  Package,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Store,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";

interface SellerSummary {
  sellerId: string;
  userId: string;
  shopName: string;
  location: string;
  description: string;
  verified: boolean;
  rating: number;
  walletAddress: string;
  did: string;
  displayName: string;
  email: string | null;
  createdAt: string;
}

interface AdminOrder extends OrderRecord {
  buyerName: string | null;
}

interface BlockchainStatus {
  connected: boolean;
  chainId: number;
  blockNumber: number | null;
  rpcUrl: string;
  error: string | null;
}

interface AdminData {
  session: SessionUser;
  syncedAt: string;
  blockchain: BlockchainStatus;
  connectedSeller: SellerSummary | null;
  sellers: SellerSummary[];
  stats: {
    totalUsers: number;
    totalSellers: number;
    totalBuyers: number;
    totalProducts: number;
    verifiedProducts: number;
    pendingCredentials: number;
    revokedCredentials: number;
    totalIssuers: number;
    totalOrders: number;
  };
  products: ProductRecord[];
  orders: AdminOrder[];
  issuers: { id: string; name: string; issuer_did: string; wallet_address: string; active: number }[];
  credentials: CredentialRecord[];
  activities: { id: string; actor_wallet: string; action: string; target_id: string; details: string; created_at: string }[];
}

type NavTab =
  | "overview"
  | "sellers"
  | "products"
  | "credentials"
  | "orders"
  | "kyc"
  | "disputes"
  | "analytics"
  | "settings";

function shortAddr(addr?: string | null) {
  if (!addr) return "N/A";
  if (addr.length <= 14) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function shortDid(did?: string | null) {
  if (!did) return "N/A";
  if (did.length <= 28) return did;
  return `${did.slice(0, 20)}...${did.slice(-6)}`;
}

export default function AdminDashboardPage() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient({ chainId: AMOY_CHAIN_ID });
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const registryAddress = getRegistryAddress();

  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [selectedSellerId, setSelectedSellerId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [issuerName, setIssuerName] = useState("");
  const [issuerWallet, setIssuerWallet] = useState("");
  const [inspectedVc, setInspectedVc] = useState<CredentialRecord | null>(null);
  const [inspectedOrder, setInspectedOrder] = useState<AdminOrder | null>(null);

  const loadAdmin = useCallback(
    async (sellerIdOverride?: string | null, silent = false) => {
      if (!silent) setSyncing(true);
      try {
        const targetId = sellerIdOverride !== undefined ? sellerIdOverride : selectedSellerId;
        const url = targetId ? `/api/admin?sellerId=${encodeURIComponent(targetId)}` : "/api/admin";
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          setAuthError(err.error || "Admin authorization required");
          setData(null);
          return;
        }
        setAuthError(null);
        const json = (await res.json()) as AdminData;
        setData(json);
      } catch {
        toast.error("Failed to synchronize with TrustCart backend");
      } finally {
        setLoading(false);
        setSyncing(false);
      }
    },
    [selectedSellerId]
  );

  useEffect(() => {
    loadAdmin(selectedSellerId, false);
    const interval = setInterval(() => {
      loadAdmin(selectedSellerId, true);
    }, 15000);
    return () => clearInterval(interval);
  }, [loadAdmin, selectedSellerId]);

  const addIssuer = async () => {
    const checksumIssuer = toChecksumAddress(issuerWallet);
    if (registryAddress && isConnected && address && publicClient && checksumIssuer && issuerName.trim()) {
      try {
        const ownerAddr = await publicClient.readContract({
          address: registryAddress,
          abi: REGISTRY_ABI,
          functionName: "owner",
        });
        if (ownerAddr.toLowerCase() === address.toLowerCase()) {
          if (chainId !== AMOY_CHAIN_ID) {
            await switchChainAsync({ chainId: AMOY_CHAIN_ID });
          }
          const txHash = await writeContractAsync({
            address: registryAddress,
            abi: REGISTRY_ABI,
            functionName: "setIssuer",
            args: [checksumIssuer, true, issuerName.trim()],
          });
          const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash as `0x${string}` });
          if (receipt.status !== "success") {
            throw new Error("On-chain setIssuer reverted");
          }
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "On-chain issuer registration failed");
        return;
      }
    }

    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add_issuer", name: issuerName, walletAddress: issuerWallet }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || "Failed to add issuer");
      return;
    }
    toast.success("Issuer registered");
    setIssuerName("");
    setIssuerWallet("");
    loadAdmin(selectedSellerId, true);
  };

  const toggleIssuer = async (issuerId: string) => {
    const target = data?.issuers.find((i) => i.id === issuerId);
    const checksumTarget = toChecksumAddress(target?.wallet_address);
    if (
      target &&
      registryAddress &&
      isConnected &&
      address &&
      publicClient &&
      checksumTarget
    ) {
      try {
        const ownerAddr = await publicClient.readContract({
          address: registryAddress,
          abi: REGISTRY_ABI,
          functionName: "owner",
        });
        if (ownerAddr.toLowerCase() === address.toLowerCase()) {
          if (chainId !== AMOY_CHAIN_ID) {
            await switchChainAsync({ chainId: AMOY_CHAIN_ID });
          }
          const txHash = await writeContractAsync({
            address: registryAddress,
            abi: REGISTRY_ABI,
            functionName: "setIssuer",
            args: [checksumTarget, !target.active, target.name],
          });
          const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash as `0x${string}` });
          if (receipt.status !== "success") {
            throw new Error("On-chain setIssuer reverted");
          }
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "On-chain issuer update failed");
        return;
      }
    }

    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_issuer", issuerId }),
    });
    toast.success("Issuer status updated");
    loadAdmin(selectedSellerId, true);
  };

  const toggleVerifySeller = async (sellerId: string) => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify_seller", sellerId }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || "Failed to update seller verification");
      return;
    }
    toast.success(d.verified ? "Seller marked KYC Verified" : "Seller verification revoked");
    loadAdmin(selectedSellerId, true);
  };

  const anchorCredential = async (cred: CredentialRecord) => {
    try {
      const res = await anchorCredentialOnChain({
        credentialId: cred.id,
        holderDid: cred.holderDid,
        expiresAt: cred.expiresAt,
        address,
        isConnected,
        chainId,
        switchChainAsync,
        writeContractAsync,
        publicClient,
      });
      if (res.reason === "not_configured") {
        toast.error("Connect an active issuer wallet on Polygon Amoy to anchor credentials.");
        return;
      }
      if (res.reason === "not_issuer") {
        toast.error("Connected wallet is not an active issuer on CredentialRegistry.");
        return;
      }
      toast.success(`Anchored ${cred.id} on Polygon Amoy`);
      setInspectedVc(null);
      loadAdmin(selectedSellerId, true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "On-chain anchoring failed");
    }
  };

  const revokeCredential = async (credentialId: string) => {
    const reason = "Revoked by TrustCart Admin";
    let txHash: string | undefined;

    try {
      txHash = await revokeCredentialOnChainIfRecorded({
        credentialId,
        reason,
        address,
        isConnected,
        chainId,
        switchChainAsync,
        writeContractAsync,
        publicClient,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "On-chain revocation failed");
      return;
    }

    const res = await fetch("/api/credentials/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credentialId, reason, txHash }),
    });
    if (res.ok) {
      toast.success(txHash ? `Revoked ${credentialId} on-chain & in registry` : `Revoked ${credentialId}`);
      setInspectedVc(null);
      loadAdmin(selectedSellerId, true);
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || "Failed to revoke credential");
    }
  };

  const exportReport = () => {
    if (!data) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      syncedAt: data.syncedAt,
      blockchain: data.blockchain,
      connectedSeller: data.connectedSeller,
      products: sellerProducts,
      orders: sellerOrders,
      credentials: sellerCredentials,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `trustcart-admin-audit-${data.connectedSeller?.sellerId || "report"}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported real-time audit report");
  };

  const connectedSeller = data?.connectedSeller || null;

  const sellerProducts = useMemo(() => {
    if (!data) return [];
    if (!connectedSeller) return data.products;
    return data.products.filter((p) => p.sellerId === connectedSeller.sellerId);
  }, [data, connectedSeller]);

  const sellerOrders = useMemo(() => {
    if (!data) return [];
    if (!connectedSeller) return data.orders;
    return data.orders.filter(
      (o) =>
        o.sellerWallet.toLowerCase() === connectedSeller.walletAddress.toLowerCase() ||
        o.sellerName === connectedSeller.shopName
    );
  }, [data, connectedSeller]);

  const sellerCredentials = useMemo(() => {
    if (!data) return [];
    if (!connectedSeller) return data.credentials;
    const productIds = new Set(sellerProducts.map((p) => p.id));
    return data.credentials.filter(
      (c) =>
        c.holderDid.toLowerCase() === connectedSeller.did.toLowerCase() ||
        c.subjectId === connectedSeller.sellerId ||
        productIds.has(c.subjectId)
    );
  }, [data, connectedSeller, sellerProducts]);

  const q = searchQuery.trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    if (!q) return sellerProducts;
    return sellerProducts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.credentials.some((c) => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q))
    );
  }, [sellerProducts, q]);

  const filteredOrders = useMemo(() => {
    if (!q) return sellerOrders;
    return sellerOrders.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.productTitle.toLowerCase().includes(q) ||
        o.buyerWallet.toLowerCase().includes(q) ||
        (o.buyerName || "").toLowerCase().includes(q) ||
        o.txHash.toLowerCase().includes(q)
    );
  }, [sellerOrders, q]);

  const filteredCredentials = useMemo(() => {
    if (!q) return sellerCredentials;
    return sellerCredentials.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.issuerName.toLowerCase().includes(q) ||
        c.holderDid.toLowerCase().includes(q)
    );
  }, [sellerCredentials, q]);

  if (authError) {
    return (
      <div className="max-w-lg mx-auto rounded-3xl bg-white/90 border border-slate-200/80 shadow-lg p-10 text-center mt-10">
        <span className="mx-auto h-12 w-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-4">
          <Lock size={22} />
        </span>
        <h1 className="text-2xl font-extrabold text-slate-900">Admin Access Protected</h1>
        <p className="text-sm text-slate-500 mt-2">{authError}</p>
        <p className="text-xs text-slate-400 mt-2">
          Sign in with an Admin account (<code className="font-mono">admin@trustcart.demo</code>) or Admin wallet via SIWE on /login.
        </p>
        <Link href="/login" className="btn btn-primary bg-blue-600 hover:bg-blue-700 mt-6">
          Authenticate on /login
        </Link>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="min-h-[70vh] rounded-3xl bg-[#EFF1F4] p-8 flex flex-col items-center justify-center gap-3 text-slate-600">
        <RefreshCw size={24} className="animate-spin text-blue-600" />
        <p className="text-sm font-semibold">Synchronizing TrustCart Admin Panel with backend & Polygon Amoy...</p>
      </div>
    );
  }

  // Real computed metrics (zero hardcoded values)
  const completedOrders = sellerOrders.filter((o) => o.escrowStatus === "DELIVERED");
  const activeEscrowOrders = sellerOrders.filter(
    (o) => o.escrowStatus === "FUNDED" || o.escrowStatus === "SHIPPED"
  );
  const disputedOrders = sellerOrders.filter((o) => o.escrowStatus === "DISPUTED");

  const totalSalesPol = completedOrders.reduce((acc, o) => acc + o.amountPol, 0);
  const totalSalesInr = completedOrders.reduce((acc, o) => acc + o.inrPrice, 0);
  const lockedEscrowPol = activeEscrowOrders.reduce((acc, o) => acc + o.amountPol, 0);
  const lockedEscrowInr = activeEscrowOrders.reduce((acc, o) => acc + o.inrPrice, 0);

  const activeSellerVcs = sellerCredentials.filter((c) => !c.revoked);
  const revokedSellerVcs = sellerCredentials.filter((c) => c.revoked);
  const verifiedProductsCount = sellerProducts.filter((p) => p.trustStatus === "verified").length;
  const verifiedSellersCount = data.sellers.filter((s) => s.verified).length;

  const lastSyncFormatted = new Date(data.syncedAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const navItems: {
    id: NavTab;
    label: string;
    subtext?: string;
    badge?: string;
    icon: React.ReactNode;
  }[] = [
    { id: "overview", label: "Dashboard Overview", icon: <LayoutDashboard size={16} /> },
    {
      id: "sellers",
      label: "Connected Sellers",
      subtext: `${verifiedSellersCount} verified`,
      icon: <Store size={16} />,
    },
    {
      id: "products",
      label: "Products & Listings",
      subtext: `${sellerProducts.length} active`,
      icon: <Package size={16} />,
    },
    {
      id: "credentials",
      label: "Verifiable Credentials",
      subtext: `${activeSellerVcs.length} VCs issued`,
      icon: <FileCheck2 size={16} />,
    },
    {
      id: "orders",
      label: "Escrow & Orders",
      subtext: `${activeEscrowOrders.length} active`,
      badge: "Live Escrow",
      icon: <Wallet size={16} />,
    },
    {
      id: "kyc",
      label: "KYC Approvals",
      subtext: `${verifiedSellersCount} Verified`,
      icon: <UserCheck size={16} />,
    },
    {
      id: "disputes",
      label: "Disputes & Audits",
      subtext: `${disputedOrders.length} open`,
      icon: <ShieldAlert size={16} />,
    },
    { id: "analytics", label: "Platform Analytics", icon: <BarChart3 size={16} /> },
    { id: "settings", label: "Platform Settings", icon: <Settings size={16} /> },
  ];

  const tabTitles: Record<NavTab, string> = {
    overview: "Overview",
    sellers: "Connected Sellers",
    products: "Products & Listings",
    credentials: "Verifiable Credentials",
    orders: "Escrow & Orders",
    kyc: "KYC Approvals",
    disputes: "Disputes & Audits",
    analytics: "Platform Analytics",
    settings: "Platform Settings",
  };

  return (
    <div className="min-h-screen -mx-4 px-4 sm:px-6 py-5 bg-[#EFF1F4] text-slate-900">
      <div className="max-w-[1440px] mx-auto space-y-5">
        {/* Top Header Bar */}
        <header className="rounded-2xl bg-white/85 backdrop-blur-md border border-slate-200/80 shadow-[0_6px_24px_-8px_rgba(15,23,42,0.06)] px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          {/* Left */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white border border-slate-200/90 shadow-sm flex items-center justify-center text-slate-800">
              <Fingerprint size={20} />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                TrustCart • Admin Panel
              </h1>
              <div className="mt-0.5 flex items-center gap-2">
                {data.blockchain.connected ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Polygon Amoy (Chain ID {data.blockchain.chainId}) • Connected
                    {data.blockchain.blockNumber ? ` #${data.blockchain.blockNumber}` : ""}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-[11px] font-semibold text-red-700">
                    <AlertTriangle size={11} />
                    Polygon Amoy (Chain ID 80002) • Sync Error
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Center Search */}
          <div className="flex-1 min-w-[240px] max-w-md relative">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sellers, DIDs, products, VCs, escrow transactions..."
              className="w-full rounded-full border border-slate-200/90 bg-slate-50/80 pl-10 pr-4 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition"
            />
          </div>

          {/* Right Wallet & Sync Status */}
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin/disputes"
              className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 transition"
            >
              Disputes Console
            </Link>
            <Link
              href="/issuer/dashboard"
              className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 transition"
            >
              Issuer Portal
            </Link>
            <div className="hidden xl:flex flex-col items-end">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                  data.blockchain.connected
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                    : "bg-red-50 border-red-200 text-red-700"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    data.blockchain.connected ? "bg-emerald-500" : "bg-red-500"
                  }`}
                />
                {data.blockchain.connected ? "Smart Contracts: Active" : "Sync Error"}
              </span>
              <span className="text-[10px] text-slate-500 mt-0.5">
                {data.blockchain.connected ? "Escrow & VC Registry Synced" : data.blockchain.error || "RPC Unreachable"}
              </span>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl bg-slate-50/90 border border-slate-200/80 px-3 py-1.5">
              <div className="h-7 w-7 rounded-lg bg-amber-50 border border-amber-200/70 flex items-center justify-center text-amber-600">
                <Wallet size={14} />
              </div>
              <div className="text-left">
                <p className="text-xs font-semibold text-slate-900 font-mono">
                  {shortAddr(data.session.walletAddress)}{" "}
                  <span className="font-sans text-[11px] text-slate-500">({data.session.displayName})</span>
                </p>
                <p className="text-[10px] text-slate-500">Network: Amoy</p>
              </div>
            </div>

            <button
              onClick={() => loadAdmin(selectedSellerId, false)}
              title="Refresh real-time sync"
              className="relative h-9 w-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 transition"
            >
              <Bell size={16} />
              <span className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-blue-600 ring-2 ring-white" />
            </button>

            <div
              title={data.session.did}
              className="h-9 w-9 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center shadow-sm"
            >
              {data.session.displayName.slice(0, 2).toUpperCase()}
            </div>
          </div>
        </header>

        {/* Body Layout: Sidebar + Main Content */}
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Left Sidebar */}
          <aside className="lg:col-span-3 rounded-3xl bg-white/85 backdrop-blur-md border border-slate-200/80 shadow-[0_10px_30px_-10px_rgba(15,23,42,0.06)] p-4 space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 border border-slate-200/80 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-800">
              <ShieldCheck size={14} className="text-slate-900" />
              TRUSTCART ADMIN
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-left transition ${
                      isActive
                        ? "bg-blue-50/90 text-blue-700 border border-blue-200/80 shadow-sm"
                        : "text-slate-700 hover:bg-slate-100/70 border border-transparent"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={isActive ? "text-blue-600" : "text-slate-400"}>{item.icon}</span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{item.label}</p>
                        {item.subtext && (
                          <p className={`text-[10px] truncate ${isActive ? "text-blue-500" : "text-slate-400"}`}>
                            {item.subtext}
                          </p>
                        )}
                      </div>
                    </div>
                    {item.badge && (
                      <span className="shrink-0 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[9px] font-bold text-emerald-700">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Seller Selector if multiple registered sellers exist */}
            {data.sellers.length > 0 && (
              <div className="pt-3 border-t border-slate-200/80 space-y-1.5">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Synced Seller Account
                </label>
                <select
                  value={connectedSeller?.sellerId || ""}
                  onChange={(e) => setSelectedSellerId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500"
                >
                  {data.sellers.map((s) => (
                    <option key={s.sellerId} value={s.sellerId}>
                      {s.shopName} ({shortAddr(s.walletAddress)})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </aside>

          {/* Main Dashboard Content */}
          <main className="lg:col-span-9 space-y-5">
            {/* Page Header */}
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-medium text-slate-500">
                  TrustCart / Admin Panel / <span className="text-slate-800 font-semibold">{tabTitles[activeTab]}</span>
                </p>
                <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-1">
                  Admin Overview — Connected Seller Sync
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                  {connectedSeller ? (
                    <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          data.blockchain.connected ? "bg-emerald-500" : "bg-amber-500"
                        }`}
                      />
                      {data.blockchain.connected
                        ? "System Live • Polygon Amoy"
                        : "Local Sync Active • Amoy RPC Offline"}{" "}
                      • Synced with{" "}
                      <strong className="text-slate-900">{connectedSeller.shopName}</strong> (
                      <span className="font-mono">{shortAddr(connectedSeller.walletAddress)}</span>)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-amber-700 font-semibold">
                      <AlertTriangle size={13} />
                      Seller Not Connected
                    </span>
                  )}
                  <span className="text-slate-400">• Last synced: {lastSyncFormatted}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => loadAdmin(selectedSellerId, false)}
                  disabled={syncing}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition"
                >
                  <RefreshCw size={13} className={syncing ? "animate-spin" : ""} />
                  {syncing ? "Syncing..." : "Sync"}
                </button>
                <button
                  disabled={!connectedSeller}
                  onClick={() => connectedSeller && toggleVerifySeller(connectedSeller.sellerId)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-xs font-semibold shadow-sm shadow-blue-600/20 transition disabled:opacity-50"
                >
                  <Plus size={14} />
                  {connectedSeller?.verified ? "Seller Verified" : "Verify Seller"}
                </button>
                <button
                  onClick={() => setActiveTab("credentials")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 shadow-sm transition"
                >
                  Audit VC Registry
                </button>
                <button
                  onClick={exportReport}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 shadow-sm transition"
                >
                  <Download size={13} /> Export Report
                </button>
              </div>
            </div>

            {/* Top Metrics Row (4 frosted glass cards, 100% real DB values) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-white/85 backdrop-blur-md border border-slate-200/80 shadow-[0_8px_24px_-10px_rgba(15,23,42,0.06)] p-5">
                <p className="text-xs font-semibold text-slate-500">Total Platform Sales</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1.5">
                  {completedOrders.length > 0 ? `${totalSalesPol.toFixed(4)} POL` : "0 POL"}
                </p>
                <p className="text-xs font-medium text-slate-600 mt-0.5">
                  ₹{totalSalesInr.toLocaleString("en-IN")} INR
                </p>
                <p className="text-[11px] text-slate-400 mt-2">
                  {completedOrders.length} completed orders • {connectedSeller ? connectedSeller.shopName : "No seller"}
                </p>
              </div>

              <div className="rounded-2xl bg-white/85 backdrop-blur-md border border-slate-200/80 shadow-[0_8px_24px_-10px_rgba(15,23,42,0.06)] p-5">
                <p className="text-xs font-semibold text-slate-500">Active Seller Listings</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1.5">{sellerProducts.length} Products</p>
                <p className="text-xs font-medium text-emerald-600 mt-0.5">
                  {verifiedProductsCount} fully verified
                </p>
                <p className="text-[11px] text-slate-400 mt-2">
                  Synced directly from SQLite products table
                </p>
              </div>

              <div className="rounded-2xl bg-white/85 backdrop-blur-md border border-slate-200/80 shadow-[0_8px_24px_-10px_rgba(15,23,42,0.06)] p-5">
                <p className="text-xs font-semibold text-slate-500">Funds Locked in Escrow</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1.5">
                  {activeEscrowOrders.length > 0 ? `${lockedEscrowPol.toFixed(4)} POL` : "0 POL"}
                </p>
                <p className="text-xs font-medium text-slate-600 mt-0.5">
                  ₹{lockedEscrowInr.toLocaleString("en-IN")} INR
                </p>
                <p className="text-[11px] text-slate-400 mt-2">
                  {activeEscrowOrders.length} order(s) awaiting delivery confirmation
                </p>
              </div>

              <div className="rounded-2xl bg-white/85 backdrop-blur-md border border-slate-200/80 shadow-[0_8px_24px_-10px_rgba(15,23,42,0.06)] p-5">
                <p className="text-xs font-semibold text-slate-500">Issued Seller VCs</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1.5">{activeSellerVcs.length} Active</p>
                <p className="text-xs font-medium text-slate-600 mt-0.5">
                  {revokedSellerVcs.length} Revoked
                </p>
                <p className="text-[11px] text-slate-400 mt-2">
                  W3C Verifiable Credentials in registry
                </p>
              </div>
            </div>

            {/* Main Content Switcher */}
            {activeTab === "overview" && (
              <div className="grid xl:grid-cols-12 gap-5 items-start">
                {/* Left Large Card: Connected Seller & Product Inventory Audit */}
                <section className="xl:col-span-7 rounded-3xl bg-white/90 backdrop-blur-md border border-slate-200/80 shadow-[0_10px_30px_-10px_rgba(15,23,42,0.06)] p-6 space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-base font-bold text-slate-900">
                      Connected Seller & Product Inventory Audit
                    </h3>
                    <span className="text-[11px] font-semibold text-slate-400">
                      {filteredProducts.length} listing(s)
                    </span>
                  </div>

                  {/* Seller Identity Banner */}
                  {connectedSeller ? (
                    <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <p className="font-bold text-slate-900 text-sm">
                          Seller: {connectedSeller.shopName}
                        </p>
                        <p className="text-slate-500 font-mono">
                          Wallet: {shortAddr(connectedSeller.walletAddress)} • DID: {shortDid(connectedSeller.did)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                            connectedSeller.verified
                              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                              : "bg-amber-50 border-amber-200 text-amber-700"
                          }`}
                        >
                          <CheckCircle2 size={12} />
                          {connectedSeller.verified ? "KYC Verified" : "Pending KYC"}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Store Live
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs font-semibold text-amber-800">
                      Seller Not Connected — No registered seller found in database.
                    </div>
                  )}

                  {/* Product Table */}
                  {filteredProducts.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                      No data available
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            <th className="pb-3 pr-3">Product Name</th>
                            <th className="pb-3 pr-3">Price</th>
                            <th className="pb-3 pr-3">Stock</th>
                            <th className="pb-3 pr-3">Attached VC</th>
                            <th className="pb-3 text-right">Admin Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredProducts.map((p) => {
                            const primaryVc = p.credentials[0] || null;
                            return (
                              <tr key={p.id} className="hover:bg-slate-50/70 transition">
                                <td className="py-3.5 pr-3">
                                  <p className="font-semibold text-slate-900">{p.title}</p>
                                  <p className="text-[11px] text-slate-400">{p.category}</p>
                                </td>
                                <td className="py-3.5 pr-3 font-semibold text-slate-800 whitespace-nowrap">
                                  {p.pricePol} POL
                                </td>
                                <td className="py-3.5 pr-3 text-slate-600 whitespace-nowrap">
                                  {p.stock} in stock
                                </td>
                                <td className="py-3.5 pr-3">
                                  {primaryVc ? (
                                    <div
                                      className={`inline-flex flex-col rounded-xl px-3 py-1.5 text-left border max-w-[210px] ${
                                        primaryVc.revoked
                                          ? "bg-red-50 border-red-200 text-red-700"
                                          : "bg-emerald-50 border-emerald-200 text-emerald-700"
                                      }`}
                                    >
                                      <span className="text-[11px] font-semibold leading-snug">{primaryVc.name}</span>
                                      <span className="font-mono text-[10px] opacity-80 truncate">{primaryVc.id}</span>
                                    </div>
                                  ) : (
                                    <span className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                                      No VC Attached
                                    </span>
                                  )}
                                </td>
                                <td className="py-3.5 text-right whitespace-nowrap space-x-1.5">
                                  {primaryVc && (
                                    <button
                                      onClick={() => setInspectedVc(primaryVc)}
                                      className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition"
                                    >
                                      Inspect VC
                                    </button>
                                  )}
                                  <Link
                                    href={`/product/${p.id}`}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition"
                                  >
                                    Audit <ExternalLink size={10} />
                                  </Link>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Right Column */}
                <div className="xl:col-span-5 space-y-5">
                  {/* Right Upper Card: On-Chain Escrow & Order Monitoring */}
                  <section className="rounded-3xl bg-white/90 backdrop-blur-md border border-slate-200/80 shadow-[0_10px_30px_-10px_rgba(15,23,42,0.06)] p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold text-slate-900">On-Chain Escrow & Order Monitoring</h3>
                      <span className="text-[11px] font-semibold text-slate-400">{filteredOrders.length} orders</span>
                    </div>

                    {filteredOrders.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                        No data available
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredOrders.slice(0, 5).map((o) => {
                          const isLocked = o.escrowStatus === "FUNDED" || o.escrowStatus === "SHIPPED";
                          const isDelivered = o.escrowStatus === "DELIVERED";
                          return (
                            <div
                              key={o.id}
                              className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5 flex flex-wrap items-center justify-between gap-3"
                            >
                              <div className="min-w-0 space-y-1">
                                <p className="text-xs font-bold text-slate-900">
                                  Order #{o.id.slice(0, 8)}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {o.amountPol} POL • Seller: {o.sellerName} • Buyer:{" "}
                                  {o.buyerName || shortAddr(o.buyerWallet)}
                                </p>
                                <span
                                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                                    isLocked
                                      ? "bg-amber-50 border-amber-200 text-amber-800"
                                      : isDelivered
                                      ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                      : "bg-red-50 border-red-200 text-red-700"
                                  }`}
                                >
                                  {o.escrowStatus === "FUNDED"
                                    ? "Funded • Escrow Locked"
                                    : o.escrowStatus === "SHIPPED"
                                    ? "In Transit • Escrow Locked"
                                    : o.escrowStatus === "DELIVERED"
                                    ? "Delivered • Escrow Released"
                                    : o.escrowStatus}
                                </span>
                              </div>
                              <button
                                onClick={() => setInspectedOrder(o)}
                                className="shrink-0 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm transition"
                              >
                                {isLocked ? "Inspect Escrow" : "View Tx"}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* Right Lower Card: Verified Seller Credentials */}
                  <section className="rounded-3xl bg-white/90 backdrop-blur-md border border-slate-200/80 shadow-[0_10px_30px_-10px_rgba(15,23,42,0.06)] p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold text-slate-900">
                        Verified Seller Credentials (VC Registry — {connectedSeller?.shopName || "No Seller"})
                      </h3>
                    </div>

                    {filteredCredentials.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                        No data available
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredCredentials.slice(0, 5).map((c) => (
                          <div
                            key={c.id}
                            className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">{c.name}</p>
                              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                                Issued by: {c.issuerName} • Status:{" "}
                                <span className={c.revoked ? "text-red-600 font-semibold" : "text-emerald-600 font-semibold"}>
                                  {c.revoked ? "Revoked" : c.onChainTxHash ? "Valid & On-Chain" : "Valid"}
                                </span>{" "}
                                ({shortDid(c.holderDid)})
                              </p>
                            </div>
                            <button
                              onClick={() => setInspectedVc(c)}
                              className="shrink-0 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm transition"
                            >
                              Audit
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              </div>
            )}

            {activeTab === "sellers" && (
              <section className="rounded-3xl bg-white/90 border border-slate-200/80 p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">Registered Sellers ({data.sellers.length})</h3>
                {data.sellers.length === 0 ? (
                  <p className="text-xs text-slate-500">No data available</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.sellers.map((s) => (
                      <div key={s.sellerId} className="py-4 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <p className="font-bold text-sm text-slate-900">{s.shopName}</p>
                          <p className="text-xs text-slate-500">
                            Owner: {s.displayName} • {s.location} • Rating: {s.rating}★
                          </p>
                          <p className="font-mono text-[11px] text-slate-400 mt-0.5">
                            {s.walletAddress} · {s.did}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setSelectedSellerId(s.sellerId);
                              setActiveTab("overview");
                            }}
                            className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                          >
                            Sync Overview
                          </button>
                          <button
                            onClick={() => toggleVerifySeller(s.sellerId)}
                            className={`rounded-xl px-3 py-1.5 text-xs font-semibold border ${
                              s.verified
                                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                : "bg-blue-600 border-blue-600 text-white"
                            }`}
                          >
                            {s.verified ? "KYC Verified" : "Verify Seller"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === "products" && (
              <section className="rounded-3xl bg-white/90 border border-slate-200/80 p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">
                  Products & Listings ({filteredProducts.length})
                </h3>
                {filteredProducts.length === 0 ? (
                  <p className="text-xs text-slate-500">No data available</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredProducts.map((p) => (
                      <div key={p.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="font-bold text-sm text-slate-900">{p.title}</p>
                          <p className="text-xs text-slate-500">
                            {p.sellerName} • {p.pricePol} POL (₹{p.inrPrice}) • Stock: {p.stock} • Trust:{" "}
                            <span className="uppercase font-semibold">{p.trustStatus}</span>
                          </p>
                        </div>
                        <Link
                          href={`/product/${p.id}`}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Inspect Product
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === "credentials" && (
              <section className="rounded-3xl bg-white/90 border border-slate-200/80 p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">
                  Verifiable Credentials Registry ({filteredCredentials.length})
                </h3>
                {filteredCredentials.length === 0 ? (
                  <p className="text-xs text-slate-500">No data available</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredCredentials.map((c) => (
                      <div key={c.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="font-bold text-sm text-slate-900">
                            {c.name} <span className="font-mono text-xs text-slate-400">({c.id})</span>
                          </p>
                          <p className="text-xs text-slate-500">
                            Issuer: {c.issuerName} • Holder: <span className="font-mono">{shortDid(c.holderDid)}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {registryAddress && isConnected && !c.onChainTxHash && !c.revoked && (
                            <button
                              onClick={() => anchorCredential(c)}
                              className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              Anchor On-Chain
                            </button>
                          )}
                          <button
                            onClick={() => setInspectedVc(c)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                          >
                            Inspect VC
                          </button>
                          {!c.revoked ? (
                            <button
                              onClick={() => revokeCredential(c.id)}
                              className="rounded-xl bg-red-50 border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                            >
                              Revoke
                            </button>
                          ) : (
                            <span className="rounded-full bg-red-100 px-2.5 py-1 text-[11px] font-bold text-red-700">
                              Revoked
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === "orders" && (
              <section className="rounded-3xl bg-white/90 border border-slate-200/80 p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">Escrow & Orders ({filteredOrders.length})</h3>
                {filteredOrders.length === 0 ? (
                  <p className="text-xs text-slate-500">No data available</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredOrders.map((o) => (
                      <div key={o.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="font-bold text-sm text-slate-900">
                            Order #{o.id.slice(0, 8)} — {o.productTitle}
                          </p>
                          <p className="text-xs text-slate-500">
                            {o.amountPol} POL • Buyer: {o.buyerName || shortAddr(o.buyerWallet)} • Status: {o.escrowStatus}
                          </p>
                        </div>
                        <button
                          onClick={() => setInspectedOrder(o)}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          Inspect Escrow
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === "kyc" && (
              <section className="rounded-3xl bg-white/90 border border-slate-200/80 p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">KYC Approvals</h3>
                {data.sellers.length === 0 ? (
                  <p className="text-xs text-slate-500">No data available</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.sellers.map((s) => (
                      <div key={s.sellerId} className="py-3.5 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-bold text-sm text-slate-900">{s.shopName}</p>
                          <p className="text-xs text-slate-500 font-mono">{s.did}</p>
                        </div>
                        <button
                          onClick={() => toggleVerifySeller(s.sellerId)}
                          className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold border ${
                            s.verified
                              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                              : "bg-blue-600 border-blue-600 text-white"
                          }`}
                        >
                          {s.verified ? "Verified (Click to Revoke)" : "Approve KYC"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === "disputes" && (
              <section className="rounded-3xl bg-white/90 border border-slate-200/80 p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">Disputes & Admin Audit Log</h3>
                {disputedOrders.length === 0 ? (
                  <p className="text-xs text-slate-500">No active disputes.</p>
                ) : (
                  <div className="space-y-2">
                    {disputedOrders.map((o) => (
                      <div key={o.id} className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs">
                        Order #{o.id} ({o.amountPol} POL) — Disputed
                      </div>
                    ))}
                  </div>
                )}
                <div className="pt-4 border-t border-slate-200/80 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Activity size={13} /> Recent Audit Events
                  </p>
                  {data.activities.length === 0 ? (
                    <p className="text-xs text-slate-500">No data available</p>
                  ) : (
                    data.activities.map((a) => (
                      <div key={a.id} className="text-xs text-slate-600 flex justify-between gap-3 py-1.5 border-b border-slate-100">
                        <span>
                          <strong className="text-slate-900">{a.action}</strong> — {a.details}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 shrink-0">
                          {new Date(a.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            )}

            {activeTab === "analytics" && (
              <section className="rounded-3xl bg-white/90 border border-slate-200/80 p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">Platform Analytics (Live SQLite)</h3>
                <div className="grid sm:grid-cols-3 gap-4 text-xs">
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                    <p className="text-slate-500">Total Registered Users</p>
                    <p className="text-2xl font-extrabold text-slate-900 mt-1">{data.stats.totalUsers}</p>
                    <p className="text-slate-400 mt-1">
                      {data.stats.totalSellers} Sellers · {data.stats.totalBuyers} Buyers
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                    <p className="text-slate-500">Platform Products Verified</p>
                    <p className="text-2xl font-extrabold text-emerald-600 mt-1">
                      {data.stats.verifiedProducts} / {data.stats.totalProducts}
                    </p>
                    <p className="text-slate-400 mt-1">Across all registered sellers</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                    <p className="text-slate-500">Trusted Credential Issuers</p>
                    <p className="text-2xl font-extrabold text-blue-600 mt-1">{data.stats.totalIssuers}</p>
                    <p className="text-slate-400 mt-1">{data.stats.revokedCredentials} revoked VCs</p>
                  </div>
                </div>
              </section>
            )}

            {activeTab === "settings" && (
              <section className="rounded-3xl bg-white/90 border border-slate-200/80 p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">
                  Credential Issuers Registry ({data.issuers.length})
                </h3>
                <div className="flex flex-wrap gap-3">
                  <input
                    value={issuerName}
                    onChange={(e) => setIssuerName(e.target.value)}
                    placeholder="Issuer name (e.g. Organic India Council)"
                    className="field flex-1 min-w-[200px]"
                  />
                  <input
                    value={issuerWallet}
                    onChange={(e) => setIssuerWallet(e.target.value)}
                    placeholder="Issuer wallet address (0x...)"
                    className="field flex-1 min-w-[220px]"
                  />
                  <button onClick={addIssuer} className="btn btn-primary bg-blue-600 hover:bg-blue-700">
                    <Plus size={15} /> Add Issuer
                  </button>
                </div>
                <div className="divide-y divide-slate-100 text-sm">
                  {data.issuers.map((iss) => (
                    <div key={iss.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-slate-900">{iss.name}</p>
                        <p className="font-mono text-xs text-slate-400">{iss.issuer_did}</p>
                      </div>
                      <button
                        onClick={() => toggleIssuer(iss.id)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {iss.active ? "Active (Click to Disable)" : "Disabled (Click to Enable)"}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </main>
        </div>
      </div>

      {/* VC Inspection Modal */}
      {inspectedVc && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  W3C Verifiable Credential Audit
                </p>
                <h4 className="text-lg font-extrabold text-slate-900 mt-0.5">{inspectedVc.name}</h4>
                <p className="font-mono text-xs text-slate-500">{inspectedVc.id}</p>
              </div>
              <button
                onClick={() => setInspectedVc(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs space-y-1.5">
              <p>
                <strong>Issuer:</strong> {inspectedVc.issuerName} (<span className="font-mono">{inspectedVc.issuerDid}</span>)
              </p>
              <p>
                <strong>Holder DID:</strong> <span className="font-mono">{inspectedVc.holderDid}</span>
              </p>
              <p>
                <strong>Issued:</strong> {new Date(inspectedVc.issuedAt).toLocaleString()}
              </p>
              <p>
                <strong>Status:</strong>{" "}
                <span className={inspectedVc.revoked ? "text-red-600 font-bold" : "text-emerald-600 font-bold"}>
                  {inspectedVc.revoked ? `Revoked (${inspectedVc.revocationReason || "Admin action"})` : "Valid"}
                </span>
              </p>
              {inspectedVc.onChainTxHash && (
                <p>
                  <strong>On-Chain Tx:</strong> <span className="font-mono">{inspectedVc.onChainTxHash}</span>
                </p>
              )}
            </div>

            <pre className="max-h-56 overflow-auto rounded-2xl bg-slate-900 text-slate-100 p-4 text-[11px] font-mono">
              {JSON.stringify(inspectedVc.vcJson, null, 2)}
            </pre>

            <div className="flex justify-end gap-2">
              {registryAddress && isConnected && !inspectedVc.onChainTxHash && !inspectedVc.revoked && (
                <button
                  onClick={() => anchorCredential(inspectedVc)}
                  className="rounded-full bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-xs font-semibold"
                >
                  Anchor On-Chain
                </button>
              )}
              {!inspectedVc.revoked && (
                <button
                  onClick={() => revokeCredential(inspectedVc.id)}
                  className="rounded-full bg-red-600 hover:bg-red-700 text-white px-4 py-2 text-xs font-semibold"
                >
                  Revoke Credential
                </button>
              )}
              <button
                onClick={() => setInspectedVc(null)}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Escrow / Order Inspection Modal */}
      {inspectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  Escrow Transaction Inspection
                </p>
                <h4 className="text-lg font-extrabold text-slate-900 mt-0.5">
                  Order #{inspectedOrder.id}
                </h4>
              </div>
              <button
                onClick={() => setInspectedOrder(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs space-y-2">
              <p>
                <strong>Product:</strong> {inspectedOrder.productTitle}
              </p>
              <p>
                <strong>Amount:</strong> {inspectedOrder.amountPol} POL (₹{inspectedOrder.inrPrice})
              </p>
              <p>
                <strong>Seller:</strong> {inspectedOrder.sellerName} (
                <span className="font-mono">{inspectedOrder.sellerWallet}</span>)
              </p>
              <p>
                <strong>Buyer:</strong> {inspectedOrder.buyerName || "Registered Buyer"} (
                <span className="font-mono">{inspectedOrder.buyerWallet}</span>)
              </p>
              <p>
                <strong>Escrow Status:</strong> {inspectedOrder.escrowStatus} ({inspectedOrder.paymentMode})
              </p>
              <p className="break-all">
                <strong>Tx Hash:</strong> <span className="font-mono">{inspectedOrder.txHash}</span>
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <Link
                href={`/orders/${inspectedOrder.id}`}
                className="rounded-full bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-xs font-semibold"
              >
                Open Order Page
              </Link>
              <button
                onClick={() => setInspectedOrder(null)}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

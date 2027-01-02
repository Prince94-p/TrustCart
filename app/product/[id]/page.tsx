"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAccount, useChainId, usePublicClient, useSwitchChain, useWriteContract } from "wagmi";
import { parseEther } from "viem";
import { AMOY_CHAIN_ID, ESCROW_ABI } from "@/lib/wagmi";
import { getEscrowAddress, toBytes32Key, toChecksumAddress } from "@/lib/contracts";
import { ClaimVerificationState, ProductRecord } from "@/lib/types";
import TrustBadge from "@/components/TrustBadge";
import ConfirmationModal from "@/components/ConfirmationModal";
import ProductCard from "@/components/ProductCard";
import SafeImage from "@/components/SafeImage";
import ShareProductButton from "@/components/ShareProductButton";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { toast } from "sonner";
import {
  AlertOctagon,
  ArrowLeft,
  CheckCircle2,
  Copy,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  Trash2,
  Truck,
} from "lucide-react";

const claimBadgeStyle: Record<ClaimVerificationState, string> = {
  verified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  unverified: "bg-amber-50 text-amber-700 border-amber-200",
  mismatch: "bg-orange-50 text-orange-700 border-orange-200",
  expired: "bg-slate-100 text-slate-600 border-slate-200",
  revoked: "bg-red-50 text-red-700 border-red-200",
};

const claimBadgeLabel: Record<ClaimVerificationState, string> = {
  verified: "Verified",
  unverified: "Unverified",
  mismatch: "Mismatch",
  expired: "Expired",
  revoked: "Revoked",
};

export default function ProductDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient({ chainId: AMOY_CHAIN_ID });
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const escrowAddress = getEscrowAddress();
  const onChainReady = Boolean(isConnected && address && escrowAddress);

  const [product, setProduct] = useState<ProductRecord | null>(null);
  const [sessionUser, setSessionUser] = useState<{ id: string; role: string; walletAddress: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [verifyResults, setVerifyResults] = useState<
    Record<
      string,
      {
        valid: boolean;
        signatureValid: boolean;
        expired: boolean;
        revoked: boolean;
        verifiedAt: string;
        onChain?: {
          configured: boolean;
          recorded: boolean;
          valid: boolean;
          revoked: boolean;
          expired: boolean;
          txHash: string | null;
        } | null;
      }
    >
  >({});
  const [liveAi, setLiveAi] = useState<{ engine: string; overallRisk: string; summary: string } | null>(null);
  const [aiChecking, setAiChecking] = useState(false);
  const [showJsonId, setShowJsonId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [reviews, setReviews] = useState<
    { id: string; author_name: string; rating: number; comment: string; is_demo: number; created_at: string }[]
  >([]);
  const [relatedProducts, setRelatedProducts] = useState<ProductRecord[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [pincode, setPincode] = useState("");
  const [deliveryInfo, setDeliveryInfo] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetchJsonWithWakeup<{ product?: ProductRecord }>(`/api/products/${id}`, {
        signal: controller.signal,
      }).catch(() => null),
      fetchJsonWithWakeup<{ user?: { id: string; role: string; walletAddress: string } | null }>(
        "/api/auth/session",
        { signal: controller.signal }
      ).catch(() => null),
      fetchJsonWithWakeup<{ reviews?: typeof reviews }>(`/api/reviews?productId=${encodeURIComponent(id)}`, {
        signal: controller.signal,
      }).catch(() => null),
      fetchJsonWithWakeup<{ products?: ProductRecord[] }>("/api/products", {
        signal: controller.signal,
      }).catch(() => null),
    ])
      .then(([pData, sData, rData, allData]) => {
        const loaded = pData?.product || null;
        setProduct(loaded);
        setSessionUser(sData?.user || null);
        setReviews(rData?.reviews || []);
        if (loaded && allData?.products) {
          const others = allData.products.filter((p) => p.id !== loaded.id);
          const sameCat = others.filter((p) => p.category === loaded.category);
          setRelatedProducts((sameCat.length >= 2 ? sameCat : others).slice(0, 4));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [id]);

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !reviewComment.trim()) return;
    setSubmittingReview(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          rating: reviewRating,
          comment: reviewComment.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to post review");
      setReviews((prev) => [data.review, ...prev]);
      setReviewComment("");
      toast.success("Review submitted!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit review");
    } finally {
      setSubmittingReview(false);
    }
  };

  const verifySignature = async (credentialId: string) => {
    try {
      const res = await fetch("/api/credentials/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credentialId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");
      setVerifyResults((prev) => ({ ...prev, [credentialId]: data }));
      if (data.valid) {
        toast.success(`Cryptographic ES256 signature valid for ${credentialId}`);
      } else if (data.revoked) {
        toast.error(`${credentialId} is REVOKED`);
      } else if (data.expired) {
        toast.warning(`${credentialId} is EXPIRED`);
      } else {
        toast.error(`Signature invalid for ${credentialId}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to verify credential");
    }
  };

  const runBuyerAiCheck = async () => {
    if (!product) return;
    setAiChecking(true);
    try {
      const res = await fetch("/api/ai/verify-claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product: product.title,
          description: product.description,
          claims: product.claims.map((c) => c.claimText),
          credentialIds: product.credentials.map((c) => c.id),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "AI service unavailable");
        return;
      }
      setLiveAi(data);
      toast.success("Live Gemini AI claim analysis complete");
    } finally {
      setAiChecking(false);
    }
  };

  const handleEscrowPayment = async () => {
    if (!product) return;
    setPaying(true);
    try {
      let paymentMode: "onchain" | "simulated" = "simulated";
      let txHash: string | undefined;
      let onChainOrderId: string | undefined;

      if (isConnected && address) {
        const checksumSeller = toChecksumAddress(product.sellerWallet);
        if (!escrowAddress) {
          toast.info("Escrow contract address not configured in .env.local; proceeding in simulated escrow mode.");
        } else if (!checksumSeller) {
          toast.error("Seller wallet is not a valid EVM address for on-chain escrow.");
          setPaying(false);
          return;
        } else if (checksumSeller.toLowerCase() === address.toLowerCase()) {
          toast.error("Buyer and seller wallets cannot be the same for on-chain escrow.");
          setPaying(false);
          return;
        } else {
          if (chainId !== AMOY_CHAIN_ID) {
            await switchChainAsync({ chainId: AMOY_CHAIN_ID });
          }
          try {
            const orderKey = toBytes32Key(`${product.id}-${Date.now()}-${Math.random()}`);
            txHash = await writeContractAsync({
              address: escrowAddress,
              abi: ESCROW_ABI,
              functionName: "createEscrow",
              args: [orderKey, checksumSeller],
              value: parseEther(product.pricePol.toFixed(6)),
            });
            if (publicClient) {
              const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash as `0x${string}` });
              if (receipt.status !== "success") {
                throw new Error("On-chain escrow transaction reverted");
              }
            }
            onChainOrderId = orderKey;
            paymentMode = "onchain";
          } catch (txErr) {
            const msg = txErr instanceof Error ? txErr.message : "Wallet transaction rejected";
            toast.error(msg);
            setPaying(false);
            return;
          }
        }
      }

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          paymentMode,
          txHash,
          onChainOrderId,
          buyerWallet: address,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Order creation failed");

      setModalOpen(false);
      toast.success(
        paymentMode === "onchain"
          ? "Polygon Amoy escrow funded!"
          : "Simulated escrow funded (demo mode)"
      );
      router.push(`/orders/${data.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return <div className="max-w-6xl mx-auto card p-12 text-center text-neutral-500">Loading product passport...</div>;
  }

  if (!product) {
    return (
      <div className="max-w-lg mx-auto card p-10 text-center mt-8">
        <h1 className="text-xl font-bold">Product not found</h1>
        <p className="text-sm text-neutral-500 mt-2">This listing does not exist in the TrustCart database.</p>
        <Link href="/marketplace" className="btn btn-primary mt-5">
          Back to Marketplace
        </Link>
      </div>
    );
  }

  const isRevoked = product.trustStatus === "revoked";
  const isOwnerOrAdmin =
    Boolean(sessionUser) &&
    (sessionUser?.role === "admin" ||
      product.sellerWallet.toLowerCase() === sessionUser?.walletAddress?.toLowerCase());

  const removePublishedProduct = async () => {
    const res = await fetch(`/api/products/${product.id}`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || "Failed to remove product");
      return;
    }
    toast.success(`Removed "${product.title}" from marketplace`);
    router.push("/seller/dashboard");
  };

  return (
    <div className="max-w-6xl mx-auto">
      <Link
        href="/marketplace"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 hover:text-neutral-900 mb-6"
      >
        <ArrowLeft size={15} /> Back to Marketplace
      </Link>

      <div className="grid lg:grid-cols-2 gap-10 items-start">
        <div className="space-y-3">
          <div className="relative aspect-square rounded-3xl overflow-hidden bg-neutral-100 border border-neutral-200">
            <SafeImage
              src={product.images?.[activeImage] || product.imageUrl}
              alt={product.title}
              fill
              className="object-cover"
            />
          </div>
          {product.images && product.images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {product.images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  className={`relative h-16 w-16 shrink-0 rounded-xl overflow-hidden border-2 transition ${
                    activeImage === i ? "border-blue-600" : "border-neutral-200 opacity-75 hover:opacity-100"
                  }`}
                >
                  <SafeImage src={img} alt={`${product.title} ${i + 1}`} fill className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full bg-neutral-100 px-3 py-1 font-semibold uppercase tracking-wider text-neutral-600">
                {product.category}
              </span>
              <TrustBadge status={product.trustStatus} />
              <span className="text-neutral-400">{product.stock} in stock</span>
            </div>
            <ShareProductButton
              productId={product.id}
              productTitle={product.title}
              sellerName={product.sellerName}
              inrPrice={product.inrPrice}
            />
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900 mt-3">
            {product.title}
          </h1>

          <div className="flex items-center gap-3 mt-3">
            <span className="text-2xl font-extrabold text-neutral-900">
              ₹{product.inrPrice.toLocaleString("en-IN")}
            </span>
            <span className="text-sm font-semibold text-blue-700">({product.pricePol.toFixed(3)} POL)</span>
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-neutral-700">
              <Star size={14} className="fill-neutral-900 text-neutral-900" />
              {product.rating.toFixed(1)} ({product.reviewCount})
            </span>
          </div>

          <p className="text-neutral-600 mt-4 leading-relaxed">{product.description}</p>

          {/* Seller DID & Status */}
          <div className="card p-5 mt-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">Seller</p>
                <Link
                  href={`/store/${product.sellerId}`}
                  className="font-bold text-base text-neutral-900 hover:text-blue-600 transition mt-1 inline-block"
                >
                  {product.sellerName} →
                </Link>
                <p className="text-xs text-neutral-500 mt-0.5">{product.sellerLocation}</p>
                <p className="font-mono text-[11px] text-neutral-400 mt-1 break-all">{product.sellerDid}</p>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold border ${
                  product.sellerVerified
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                <CheckCircle2 size={12} /> {product.sellerVerified ? "Verified Seller" : "Unverified Seller"}
              </span>
            </div>
          </div>

          {isRevoked && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 mt-5 flex gap-3 items-start text-sm text-red-800">
              <AlertOctagon size={18} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Purchase blocked · Credential revoked</p>
                <p className="text-xs mt-1">
                  An attached credential was revoked by its issuer. Escrow checkout is disabled for buyer safety.
                </p>
              </div>
            </div>
          )}

          {/* Pincode Delivery Checker & Quantity */}
          <div className="card p-4 mt-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-neutral-700">
                <span>Quantity:</span>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-2 py-1">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="h-6 w-6 rounded-full hover:bg-neutral-100 flex items-center justify-center"
                  >
                    <Minus size={12} />
                  </button>
                  <span className="w-6 text-center font-bold text-neutral-900">{quantity}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, Math.min(10, product.stock)), q + 1))}
                    className="h-6 w-6 rounded-full hover:bg-neutral-100 flex items-center justify-center"
                  >
                    <Plus size={12} />
                  </button>
                </div>
              </div>
              <span className="text-xs font-bold text-neutral-900">
                Subtotal: ₹{(product.inrPrice * quantity).toLocaleString("en-IN")}
              </span>
            </div>

            <div className="pt-2 border-t border-neutral-100 flex flex-wrap items-center gap-2">
              <MapPin size={14} className="text-blue-600 shrink-0" />
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ""))}
                placeholder="Enter 6-digit pincode"
                className="field !w-40 !py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (pincode.length !== 6) {
                    toast.error("Enter a valid 6-digit Indian pincode");
                    return;
                  }
                  const days = Number(pincode[0]) <= 3 ? "2–3" : "3–5";
                  setDeliveryInfo(`Free Escrow-Protected Delivery to ${pincode} in ${days} business days`);
                }}
                className="btn btn-secondary !py-1.5 !px-3 text-xs"
              >
                Check
              </button>
              {deliveryInfo && (
                <p className="w-full text-xs font-semibold text-emerald-700 flex items-center gap-1.5 mt-1">
                  <Truck size={13} /> {deliveryInfo}
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 grid sm:grid-cols-2 gap-3">
            <button
              disabled={isRevoked}
              onClick={() => {
                if (!sessionUser) {
                  toast.error("Please log in first to purchase products");
                  router.push("/login");
                  return;
                }
                setModalOpen(true);
              }}
              className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full py-3.5 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isRevoked
                ? "Escrow Disabled (Revoked)"
                : !sessionUser
                ? "Login to Purchase"
                : onChainReady
                ? "Buy with Amoy Escrow"
                : "Buy with Demo Escrow"}
            </button>

            <button
              type="button"
              disabled={isRevoked}
              onClick={async () => {
                if (!sessionUser) {
                  toast.info("Please sign in to add items to your cart");
                  router.push("/login");
                  return;
                }
                const res = await fetch("/api/cart", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ productId: product.id, quantity }),
                });
                const d = await res.json();
                if (!res.ok) {
                  toast.error(d.error || "Could not add to cart");
                  return;
                }
                window.dispatchEvent(new Event("trustcart-auth-change"));
                toast.success(`Added ${quantity} to cart`);
              }}
              className="btn btn-secondary w-full py-3.5 text-sm disabled:opacity-50"
            >
              <ShoppingCart size={16} /> Add to Cart
            </button>
          </div>

          <p className="text-xs text-neutral-400 mt-2.5 text-center">
            {onChainReady
              ? "Connected wallet will prompt for explicit TrustCartEscrow confirmation (0.05 POL max cap)."
              : isConnected
              ? "Escrow contract not configured in .env.local — proceeding in simulated escrow mode."
              : "Connect MetaMask for Amoy testnet tx, or proceed in clearly labelled simulated escrow mode."}
          </p>

          {isOwnerOrAdmin && (
            <button
              onClick={removePublishedProduct}
              className="btn btn-secondary text-red-600 border-red-200 hover:bg-red-50 w-full mt-3 py-2.5 text-sm"
            >
              <Trash2 size={15} /> Remove Published Product
            </button>
          )}
        </div>
      </div>

      {/* Verification Table + AI Report + Underlying Credentials */}
      <div className="grid lg:grid-cols-2 gap-6 mt-10">
        <section className="card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="font-bold text-lg text-neutral-900">Claim Verification Table</h2>
            <button
              onClick={runBuyerAiCheck}
              disabled={aiChecking}
              className="btn btn-secondary !py-1.5 !px-3 text-xs text-blue-700"
            >
              <Sparkles size={13} /> {aiChecking ? "Analyzing..." : "Run Live AI Analysis"}
            </button>
          </div>

          <div className="overflow-x-auto border border-neutral-200 rounded-2xl">
            <table className="w-full text-sm text-left">
              <thead className="bg-neutral-50 text-neutral-500 text-xs uppercase">
                <tr>
                  <th className="py-3 px-4">Claim</th>
                  <th className="py-3 px-4">Verification</th>
                  <th className="py-3 px-4">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {product.claims.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 font-semibold text-neutral-900">{c.claimText}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${claimBadgeStyle[c.status]}`}>
                        {claimBadgeLabel[c.status]}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-neutral-600">{c.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {(liveAi || product.latestAiReport) && (
            <div className="mt-4 rounded-2xl bg-neutral-50 border border-neutral-200 p-4 text-xs text-neutral-600">
              <p className="font-bold text-neutral-900">
                AI Analysis Summary ({(liveAi || product.latestAiReport)?.engine}) · Risk:{" "}
                {(liveAi || product.latestAiReport)?.overallRisk.toUpperCase()}
              </p>
              <p className="mt-1">{(liveAi || product.latestAiReport)?.summary}</p>
            </div>
          )}
        </section>

        <section className="card p-6">
          <h2 className="font-bold text-lg text-neutral-900 mb-4">Underlying Verifiable Credentials</h2>
          {product.credentials.length === 0 ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              No credentials are attached to this listing.
            </div>
          ) : (
            <div className="space-y-4">
              {product.credentials.map((cred) => {
                const v = verifyResults[cred.id];
                return (
                  <div key={cred.id} className="rounded-2xl border border-neutral-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm text-neutral-900">{cred.name}</p>
                        <p className="font-mono text-xs text-neutral-500">{cred.id}</p>
                        <p className="text-xs text-neutral-500 mt-1">Issuer: {cred.issuerName}</p>
                        <p className="text-xs text-neutral-400">
                          Expires: {cred.expiresAt.slice(0, 10)} · {cred.isDemo ? "Demo VC (ES256 Signed)" : "Production VC"}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => verifySignature(cred.id)}
                          className="btn btn-secondary !py-1.5 !px-3 text-xs"
                        >
                          <ShieldCheck size={13} /> Verify Signature
                        </button>
                        <button
                          onClick={() => setShowJsonId(showJsonId === cred.id ? null : cred.id)}
                          className="btn btn-secondary !py-1.5 !px-3 text-xs"
                        >
                          {showJsonId === cred.id ? "Hide VC" : "Inspect VC"}
                        </button>
                      </div>
                    </div>

                    {v && (
                      <div className="mt-3 rounded-xl bg-neutral-50 border border-neutral-200 p-3 text-xs space-y-1">
                        <p>
                          ES256 Signature:{" "}
                          <b className={v.signatureValid ? "text-emerald-700" : "text-red-600"}>
                            {v.signatureValid ? "✓ Cryptographically Valid" : "✗ Invalid"}
                          </b>
                        </p>
                        <p>
                          Revocation: <b className={v.revoked ? "text-red-600" : "text-emerald-700"}>{v.revoked ? "✗ Revoked" : "✓ Active"}</b> ·
                          Expiration: <b className={v.expired ? "text-amber-700" : "text-emerald-700"}>{v.expired ? "Expired" : "Valid"}</b>
                        </p>
                        {v.onChain?.configured && (
                          <p>
                            Amoy Registry:{" "}
                            <b className={v.onChain.recorded ? (v.onChain.valid ? "text-emerald-700" : "text-red-600") : "text-neutral-600"}>
                              {!v.onChain.recorded
                                ? "Not anchored on-chain (ES256 off-chain)"
                                : v.onChain.revoked
                                ? "✗ Revoked On-Chain"
                                : v.onChain.expired
                                ? "Expired On-Chain"
                                : "✓ Valid On-Chain"}
                            </b>
                          </p>
                        )}
                      </div>
                    )}

                    {showJsonId === cred.id && (
                      <div className="relative mt-3">
                        <button
                          aria-label="Copy VC JSON"
                          onClick={() => {
                            navigator.clipboard.writeText(JSON.stringify(cred.vcJson, null, 2));
                            toast.success("VC JSON copied");
                          }}
                          className="absolute right-2 top-2 btn btn-secondary !p-1.5 text-xs"
                        >
                          <Copy size={13} />
                        </button>
                        <pre className="rounded-xl bg-neutral-950 text-emerald-300 p-3 pt-10 text-[11px] overflow-auto max-h-56">
                          {JSON.stringify(cred.vcJson, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Reviews Section */}
      <section className="mt-14 space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Reviews</p>
            <h2 className="text-2xl font-extrabold text-neutral-900 mt-1">
              Buyer Feedback ({reviews.length})
            </h2>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4">
            {/* Rating Breakdown Bars */}
            <div className="card p-6 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-3xl font-extrabold text-neutral-900">{product.rating.toFixed(1)} ★</p>
                  <p className="text-xs text-neutral-500">
                    {reviews.length > 0 ? `${reviews.length} buyer reviews` : `${product.reviewCount} demo ratings`}
                  </p>
                </div>
              </div>
              <div className="space-y-1.5 pt-1">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = reviews.filter((r) => r.rating === star).length;
                  const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : star === 5 ? 70 : star === 4 ? 20 : 10;
                  return (
                    <div key={star} className="flex items-center gap-2 text-xs">
                      <span className="w-7 font-semibold text-neutral-600">{star}★</span>
                      <div className="flex-1 h-2 rounded-full bg-neutral-200 overflow-hidden">
                        <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-8 text-right text-neutral-400 font-mono">{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card p-6">
              <h3 className="font-bold text-neutral-900">Write a Review</h3>
            {sessionUser ? (
              <form onSubmit={submitReview} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Rating</label>
                  <select
                    className="field"
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} Star{r > 1 ? "s" : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Comment</label>
                  <textarea
                    rows={3}
                    required
                    className="field"
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share your experience with this product and its verification..."
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full disabled:opacity-60"
                >
                  {submittingReview ? "Submitting..." : "Submit Review"}
                </button>
              </form>
            ) : (
              <p className="text-sm text-neutral-500 mt-2">
                Please{" "}
                <Link href="/login" className="text-blue-600 font-semibold underline">
                  sign in
                </Link>{" "}
                to leave a review.
              </p>
            )}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {reviews.length > 0 ? (
              reviews.map((rev) => (
                <div key={rev.id} className="card p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-neutral-900">{rev.author_name}</span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                      <Star size={12} className="fill-amber-400 text-amber-400" /> {rev.rating}/5
                    </span>
                  </div>
                  <p className="text-sm text-neutral-600">{rev.comment}</p>
                  <p className="text-[11px] text-neutral-400">
                    {new Date(rev.created_at).toLocaleDateString()}
                    {rev.is_demo ? " · Demo Review" : ""}
                  </p>
                </div>
              ))
            ) : (
              <div className="card p-8 text-center text-sm text-neutral-500">
                No buyer reviews yet. Be the first to review this listing.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-14 space-y-5">
          <h2 className="text-2xl font-extrabold text-neutral-900">Related Products</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {relatedProducts.map((rp) => (
              <ProductCard key={rp.id} product={rp} />
            ))}
          </div>
        </section>
      )}

      <ConfirmationModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onConfirm={handleEscrowPayment}
        product={product.title}
        seller={product.sellerWallet}
        amount={product.pricePol}
        loading={paying}
        isOnChain={onChainReady}
      />
    </div>
  );
}

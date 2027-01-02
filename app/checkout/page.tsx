"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccount, useChainId, usePublicClient, useSwitchChain, useWriteContract } from "wagmi";
import { parseEther } from "viem";
import { AMOY_CHAIN_ID, ESCROW_ABI } from "@/lib/wagmi";
import { getEscrowAddress, toBytes32Key, toChecksumAddress } from "@/lib/contracts";
import { ProductRecord, SessionUser } from "@/lib/types";
import TrustBadge from "@/components/TrustBadge";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, Lock, ShieldCheck, Wallet } from "lucide-react";

interface CartItem {
  id: string;
  productId: string;
  quantity: number;
  product: ProductRecord;
}

interface SavedAddress {
  id: string;
  label: string;
  full_name: string;
  phone: string;
  line1: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  is_default: number;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient({ chainId: AMOY_CHAIN_ID });
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [saveAddressForFuture, setSaveAddressForFuture] = useState(true);
  const [paymentMode, setPaymentMode] = useState<"onchain" | "simulated">("simulated");
  const [submitting, setSubmitting] = useState(false);

  const [shipping, setShipping] = useState({
    fullName: "",
    phone: "",
    line1: "",
    city: "",
    state: "",
    pincode: "",
  });

  useEffect(() => {
    Promise.all([
      fetchJsonWithWakeup<{ user?: SessionUser | null }>("/api/auth/session"),
      fetchJsonWithWakeup<{ items?: CartItem[] }>("/api/cart"),
      fetchJsonWithWakeup<{ addresses?: SavedAddress[] }>("/api/addresses").catch(() => ({ addresses: [] })),
    ])
      .then(([sData, cData, aData]) => {
        setUser(sData.user || null);
        const addrs = aData.addresses || [];
        setSavedAddresses(addrs);
        if (addrs.length > 0) {
          const def = addrs[0];
          setShipping({
            fullName: def.full_name,
            phone: def.phone,
            line1: def.line1,
            city: def.city,
            state: def.state,
            pincode: def.pincode,
          });
        } else if (sData.user?.displayName) {
          setShipping((prev) => ({ ...prev, fullName: sData.user!.displayName }));
        }
        setItems(cData.items || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const escrowAddress = getEscrowAddress();
  const canUseOnChain = Boolean(escrowAddress && isConnected && address);

  const totalInr = items.reduce((s, i) => s + i.product.inrPrice * i.quantity, 0);
  const totalPol = items.reduce((s, i) => s + i.product.pricePol * i.quantity, 0);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("Please sign in to complete checkout");
      router.push("/login");
      return;
    }
    if (items.length === 0) return;

    setSubmitting(true);
    try {
      const createdOrderIds: string[] = [];

      for (const item of items) {
        if (item.product.trustStatus === "revoked") {
          throw new Error(`"${item.product.title}" has a revoked credential and cannot be purchased.`);
        }

        let txHash: string | undefined;
        let onChainOrderId: string | undefined;

        if (paymentMode === "onchain") {
          if (!canUseOnChain || !escrowAddress || !address) {
            throw new Error("Connect your Polygon Amoy wallet to use Blockchain Escrow.");
          }
          if (chainId !== AMOY_CHAIN_ID) {
            await switchChainAsync({ chainId: AMOY_CHAIN_ID });
          }
          const orderKey = `order-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
          const bytesOrderId = toBytes32Key(orderKey);
          const sellerChecksum = toChecksumAddress(item.product.sellerWallet);
          if (!sellerChecksum) throw new Error("Invalid seller wallet address");

          const hash = await writeContractAsync({
            address: escrowAddress,
            abi: ESCROW_ABI,
            functionName: "createEscrow",
            args: [bytesOrderId, sellerChecksum],
            value: parseEther(item.product.pricePol.toFixed(4)),
            chainId: AMOY_CHAIN_ID,
          });
          if (publicClient) {
            await publicClient.waitForTransactionReceipt({ hash });
          }
          txHash = hash;
          onChainOrderId = bytesOrderId;
        }

        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: item.productId,
            paymentMode,
            txHash,
            onChainOrderId,
            buyerWallet: address || user.walletAddress,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Order creation failed");
        if (data.order?.id) createdOrderIds.push(data.order.id);
      }

      if (saveAddressForFuture) {
        await fetch("/api/addresses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            label: "Checkout",
            ...shipping,
            isDefault: savedAddresses.length === 0,
          }),
        }).catch(() => {});
      }

      await fetch("/api/cart", { method: "DELETE" });
      window.dispatchEvent(new Event("trustcart-auth-change"));
      toast.success("Escrow order created!");
      router.push(`/payment/success?orderId=${encodeURIComponent(createdOrderIds[0] || "")}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Checkout failed";
      toast.error(msg);
      router.push(`/payment/failed?reason=${encodeURIComponent(msg)}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="max-w-5xl mx-auto py-8 card h-64 animate-pulse bg-neutral-100" />;
  }

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto card p-10 text-center my-10 space-y-3">
        <h1 className="text-2xl font-bold text-neutral-900">No items to check out</h1>
        <p className="text-sm text-neutral-500">Add a verified product to your cart first.</p>
        <Link href="/marketplace" className="btn btn-primary bg-blue-600 hover:bg-blue-700 mt-2">
          Browse Marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto py-6 space-y-6">
      <Link href="/cart" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={15} /> Back to Cart
      </Link>

      <h1 className="text-3xl font-extrabold text-neutral-900">Escrow Checkout</h1>

      <form onSubmit={handlePlaceOrder} className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="card p-6 space-y-4">
            <h2 className="font-bold text-lg text-neutral-900">1. Shipping Address</h2>
            {savedAddresses.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-neutral-500">Saved Addresses</p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() =>
                        setShipping({
                          fullName: addr.full_name,
                          phone: addr.phone,
                          line1: addr.line1,
                          city: addr.city,
                          state: addr.state,
                          pincode: addr.pincode,
                        })
                      }
                      className="rounded-xl border border-neutral-200 bg-neutral-50 hover:border-blue-400 p-3 text-left text-xs transition"
                    >
                      <p className="font-bold text-neutral-900">{addr.label} · {addr.full_name}</p>
                      <p className="text-neutral-600 truncate">{addr.line1}, {addr.city} - {addr.pincode}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-3">
              <input className="field" required placeholder="Full Name *" value={shipping.fullName} onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })} />
              <input className="field" required placeholder="Phone Number *" value={shipping.phone} onChange={(e) => setShipping({ ...shipping, phone: e.target.value })} />
            </div>
            <input className="field" required placeholder="Address Line *" value={shipping.line1} onChange={(e) => setShipping({ ...shipping, line1: e.target.value })} />
            <div className="grid grid-cols-3 gap-3">
              <input className="field" required placeholder="City *" value={shipping.city} onChange={(e) => setShipping({ ...shipping, city: e.target.value })} />
              <input className="field" required placeholder="State *" value={shipping.state} onChange={(e) => setShipping({ ...shipping, state: e.target.value })} />
              <input className="field" required placeholder="Pincode *" value={shipping.pincode} onChange={(e) => setShipping({ ...shipping, pincode: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs text-neutral-600 pt-1">
              <input
                type="checkbox"
                checked={saveAddressForFuture}
                onChange={(e) => setSaveAddressForFuture(e.target.checked)}
              />
              Save this address for faster future checkouts
            </label>
          </div>

          <div className="card p-6 space-y-4">
            <h2 className="font-bold text-lg text-neutral-900">2. Select Payment Mode</h2>

            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMode("onchain")}
                className={`rounded-2xl border p-4 text-left transition ${
                  paymentMode === "onchain" ? "border-blue-600 bg-blue-50/60" : "border-neutral-200 bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-700">Option 1</span>
                  <Wallet size={16} className="text-blue-600" />
                </div>
                <p className="font-bold text-sm text-neutral-900 mt-1">Blockchain Escrow</p>
                <p className="text-xs text-neutral-500 mt-1">
                  Polygon Amoy (0.05 POL cap). {canUseOnChain ? "Wallet connected." : "Connect wallet + contract required."}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMode("simulated")}
                className={`rounded-2xl border p-4 text-left transition ${
                  paymentMode === "simulated" ? "border-blue-600 bg-blue-50/60" : "border-neutral-200 bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">Option 2</span>
                  <CheckCircle2 size={16} className="text-emerald-600" />
                </div>
                <p className="font-bold text-sm text-neutral-900 mt-1">Demo Escrow (Simulated)</p>
                <p className="text-xs text-neutral-500 mt-1">
                  No wallet or real POL required. Clearly labelled as simulated.
                </p>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 card p-6 space-y-4">
          <h2 className="font-bold text-lg text-neutral-900">Trust &amp; Order Summary</h2>
          <div className="space-y-3 divide-y divide-neutral-100">
            {items.map((item) => (
              <div key={item.id} className="pt-3 first:pt-0 flex items-start justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-neutral-900">{item.product.title}</p>
                  <p className="text-xs text-neutral-500">Qty: {item.quantity} · {item.product.sellerName}</p>
                  <div className="mt-1">
                    <TrustBadge status={item.product.trustStatus} />
                  </div>
                </div>
                <p className="font-bold text-neutral-900 shrink-0">
                  ₹{(item.product.inrPrice * item.quantity).toLocaleString("en-IN")}
                </p>
              </div>
            ))}
          </div>

          <div className="border-t border-neutral-200 pt-4 space-y-2 text-sm">
            <div className="flex justify-between text-neutral-600">
              <span>Subtotal</span>
              <span>₹{totalInr.toLocaleString("en-IN")}</span>
            </div>
            <div className="flex justify-between text-neutral-600">
              <span>Shipping</span>
              <span className="text-emerald-600 font-semibold">Free</span>
            </div>
            <div className="flex justify-between font-extrabold text-base text-neutral-900 pt-1">
              <span>Total Escrow</span>
              <span>₹{totalInr.toLocaleString("en-IN")} ({totalPol.toFixed(3)} POL)</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full disabled:opacity-60"
          >
            <Lock size={15} />
            {submitting
              ? "Processing Escrow..."
              : paymentMode === "onchain"
              ? "Confirm Blockchain Payment"
              : "Confirm Simulated Escrow"}
          </button>

          <p className="text-[11px] text-neutral-400 flex items-center gap-1.5">
            <ShieldCheck size={13} className="text-emerald-600 shrink-0" />
            Funds stay locked until you confirm delivery.
          </p>
        </div>
      </form>
    </div>
  );
}

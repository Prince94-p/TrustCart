"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ProductRecord } from "@/lib/types";
import ProductCard from "@/components/ProductCard";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { ArrowLeft, CheckCircle2, MapPin, ShieldCheck, Star, Store } from "lucide-react";

interface StoreInfo {
  sellerId: string;
  shopName: string;
  location: string;
  description: string;
  verified: boolean;
  rating: number;
  walletAddress: string;
  did: string;
  createdAt: string;
}

interface StoreCredential {
  id: string;
  credential_type: string;
  name: string;
  issuer_name: string;
  issued_at: string;
  expires_at: string;
  revoked: number;
}

export default function PublicSellerStorePage() {
  const { username } = useParams<{ username: string }>();
  const [store, setStore] = useState<StoreInfo | null>(null);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [credentials, setCredentials] = useState<StoreCredential[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetchJsonWithWakeup<{
      store?: StoreInfo;
      products?: ProductRecord[];
      credentials?: StoreCredential[];
    }>(`/api/store/${encodeURIComponent(username)}`, { signal: controller.signal })
      .then((d) => {
        setStore(d.store || null);
        setProducts(d.products || []);
        setCredentials(d.credentials || []);
      })
      .catch(() => setStore(null))
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [username]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto py-8 space-y-6">
        <div className="card h-44 animate-pulse bg-neutral-100" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="card h-72 animate-pulse bg-neutral-100" />
          ))}
        </div>
      </div>
    );
  }

  if (!store) {
    return (
      <div className="max-w-xl mx-auto card p-10 text-center my-10">
        <Store size={32} className="mx-auto text-neutral-400" />
        <h1 className="text-2xl font-bold text-neutral-900 mt-3">Seller store not found</h1>
        <p className="text-sm text-neutral-500 mt-2">
          We could not find a TrustCart seller matching &ldquo;{username}&rdquo;.
        </p>
        <Link href="/marketplace" className="btn btn-primary mt-5">
          Browse Marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto py-4 space-y-8">
      <Link
        href="/marketplace"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 hover:text-neutral-900"
      >
        <ArrowLeft size={15} /> Back to Marketplace
      </Link>

      <section className="card p-6 sm:p-8 bg-gradient-to-br from-white via-[#f8fafc] to-[#eff4fb]">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="h-11 w-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
                <Store size={20} />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900">{store.shopName}</h1>
                  {store.verified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 size={12} /> Verified Seller
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500 mt-1">
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={12} /> {store.location}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-neutral-700">
                    <Star size={12} className="fill-amber-400 text-amber-400" /> {store.rating.toFixed(1)}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-sm text-neutral-600 mt-4 leading-relaxed">{store.description}</p>
            <p className="text-[11px] font-mono text-neutral-400 mt-3 break-all">DID: {store.did}</p>
          </div>

          <div className="rounded-2xl bg-white border border-neutral-200 p-4 min-w-[220px]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">Store Trust Summary</p>
            <div className="mt-2 space-y-1.5 text-xs">
              <p className="flex justify-between">
                <span className="text-neutral-500">Active Listings</span>
                <span className="font-bold text-neutral-900">{products.length}</span>
              </p>
              <p className="flex justify-between">
                <span className="text-neutral-500">Credentials</span>
                <span className="font-bold text-neutral-900">{credentials.length}</span>
              </p>
              <p className="flex justify-between">
                <span className="text-neutral-500">Verified Products</span>
                <span className="font-bold text-emerald-600">
                  {products.filter((p) => p.trustStatus === "verified").length}
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {credentials.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-neutral-900 flex items-center gap-2">
            <ShieldCheck size={18} className="text-blue-600" /> Issued W3C Credentials
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {credentials.map((c) => (
              <div key={c.id} className="card p-4 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-neutral-800 truncate">{c.id}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      c.revoked ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {c.revoked ? "Revoked" : "Active"}
                  </span>
                </div>
                <p className="font-semibold text-neutral-900">{c.name}</p>
                <p className="text-neutral-500">Issuer: {c.issuer_name}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-neutral-900">Products by {store.shopName}</h2>
        {products.length > 0 ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <div className="card p-10 text-center text-sm text-neutral-500">
            This seller has no published listings yet.
          </div>
        )}
      </section>
    </div>
  );
}

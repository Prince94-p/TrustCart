"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ProductRecord, SessionUser } from "@/lib/types";
import TrustBadge from "@/components/TrustBadge";
import SafeImage from "@/components/SafeImage";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { toast } from "sonner";
import { ArrowLeft, Edit3, ExternalLink, Plus, Trash2 } from "lucide-react";

export default function SellerProductsPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const sData = await fetchJsonWithWakeup<{ user?: SessionUser | null }>("/api/auth/session");
      setUser(sData.user || null);
      if (!sData.user) return;
      const pData = await fetchJsonWithWakeup<{ products?: ProductRecord[] }>("/api/products?includeDrafts=true");
      const all = pData.products || [];
      setProducts(
        all.filter(
          (p) =>
            sData.user!.role === "admin" ||
            p.sellerWallet.toLowerCase() === sData.user!.walletAddress.toLowerCase()
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const deleteProduct = async (id: string, title: string) => {
    const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Failed to remove product");
      return;
    }
    toast.success(`Removed "${title}"`);
    loadData();
  };

  if (loading) {
    return <div className="max-w-6xl mx-auto py-8 card h-48 animate-pulse bg-neutral-100" />;
  }

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/seller/dashboard" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
            <ArrowLeft size={15} /> Back to Seller Dashboard
          </Link>
          <h1 className="text-3xl font-extrabold text-neutral-900 mt-2">My Products ({products.length})</h1>
        </div>
        <Link href="/seller/products/new" className="btn btn-primary bg-blue-600 hover:bg-blue-700 text-xs">
          <Plus size={15} /> Add Product
        </Link>
      </div>

      {!user ? (
        <div className="card p-8 text-center">
          <Link href="/login" className="btn btn-primary">Sign in to manage products</Link>
        </div>
      ) : products.length === 0 ? (
        <div className="card p-10 text-center text-sm text-neutral-500">
          You have no products yet. Click &ldquo;Add Product&rdquo; to create your first listing.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {products.map((p) => (
            <div key={p.id} className="card overflow-hidden flex flex-col">
              <div className="relative aspect-[4/3] bg-neutral-100">
                <SafeImage src={p.imageUrl} alt={p.title} fill className="object-cover" />
                <div className="absolute top-3 left-3 flex gap-1.5">
                  <TrustBadge status={p.trustStatus} />
                  {p.status === "draft" && (
                    <span className="rounded-full bg-neutral-900/80 text-white px-2.5 py-0.5 text-[11px] font-semibold">
                      Draft
                    </span>
                  )}
                </div>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <h2 className="font-bold text-neutral-900">{p.title}</h2>
                  <p className="text-xs text-neutral-500 mt-0.5">{p.category} · Stock: {p.stock}</p>
                  <p className="text-sm font-bold text-neutral-900 mt-1">
                    ₹{p.inrPrice.toLocaleString("en-IN")} ({p.pricePol.toFixed(3)} POL)
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-neutral-100">
                  <Link href={`/seller/products/${p.id}/edit`} className="btn btn-secondary !py-1.5 !px-3 text-xs flex-1">
                    <Edit3 size={13} /> Edit
                  </Link>
                  <Link href={`/product/${p.id}`} className="btn btn-secondary !py-1.5 !px-3 text-xs">
                    <ExternalLink size={13} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => deleteProduct(p.id, p.title)}
                    className="btn btn-secondary !py-1.5 !px-3 text-xs text-red-600 hover:bg-red-50"
                    aria-label="Delete product"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

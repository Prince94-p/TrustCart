"use client";

import { useEffect, useMemo, useState } from "react";
import { PRODUCT_CATEGORIES, ProductRecord } from "@/lib/types";
import ProductCard from "@/components/ProductCard";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { Search, ShieldCheck } from "lucide-react";

export default function MarketplacePage() {
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sellerFilter, setSellerFilter] = useState("All");
  const [priceFilter, setPriceFilter] = useState<"all" | "under500" | "500to1500" | "over1500">("all");
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchJsonWithWakeup<{ products?: ProductRecord[] }>("/api/products", {
      signal: controller.signal,
    })
      .then((d) => setProducts(d.products || []))
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  const sellers = useMemo(
    () => ["All", ...Array.from(new Set(products.map((p) => p.sellerName)))],
    [products]
  );

  const allCategories = useMemo(
    () => [
      "All",
      ...Array.from(new Set([...PRODUCT_CATEGORIES, ...products.map((p) => p.category)])),
    ],
    [products]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (verifiedOnly && p.trustStatus !== "verified") return false;
      if (category !== "All" && p.category !== category) return false;
      if (sellerFilter !== "All" && p.sellerName !== sellerFilter) return false;
      if (priceFilter === "under500" && p.inrPrice >= 500) return false;
      if (priceFilter === "500to1500" && (p.inrPrice < 500 || p.inrPrice > 1500)) return false;
      if (priceFilter === "over1500" && p.inrPrice <= 1500) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.sellerName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.claims.some((c) => c.claimText.toLowerCase().includes(q))
      );
    });
  }, [products, query, category, sellerFilter, priceFilter, verifiedOnly]);

  return (
    <div className="max-w-7xl mx-auto py-4">
      <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">
        The Curated Archive
      </p>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mt-2">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900">
          Every product, with its evidence.
        </h1>
        <p className="text-sm text-neutral-500">
          {filtered.length} of {products.length} synthetic demo listings
        </p>
      </div>

      {/* Search + Filters */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400"
            size={16}
          />
          <input
            aria-label="Search products, sellers, claims"
            placeholder="Search products, sellers, or claims..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="field !rounded-full pl-11"
          />
        </div>

        <select
          aria-label="Filter by seller"
          value={sellerFilter}
          onChange={(e) => setSellerFilter(e.target.value)}
          className="rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-sm font-medium text-neutral-700 outline-none focus:border-blue-600"
        >
          {sellers.map((s) => (
            <option key={s} value={s}>
              {s === "All" ? "All Sellers" : s}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by price"
          value={priceFilter}
          onChange={(e) => setPriceFilter(e.target.value as typeof priceFilter)}
          className="rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-sm font-medium text-neutral-700 outline-none focus:border-blue-600"
        >
          <option value="all">All Prices</option>
          <option value="under500">Under ₹500</option>
          <option value="500to1500">₹500 – ₹1,500</option>
          <option value="over1500">Over ₹1,500</option>
        </select>

        <button
          onClick={() => setVerifiedOnly(!verifiedOnly)}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-medium border transition ${
            verifiedOnly
              ? "bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-600/20"
              : "bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50"
          }`}
        >
          <ShieldCheck size={15} />
          Verified only
        </button>
      </div>

      {/* Category Pills */}
      <div className="mt-4 flex flex-wrap gap-2 pb-4 border-b border-neutral-200">
        {allCategories.map((cat) => {
          const active = category === cat;
          const count = cat === "All" ? products.length : products.filter((p) => p.category === cat).length;
          return (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
                active
                  ? "bg-neutral-900 text-white border-neutral-900"
                  : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
              }`}
            >
              {cat} <span className={`ml-1 ${active ? "text-neutral-300" : "text-neutral-400"}`}>{count}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="card h-72 animate-pulse bg-neutral-100" />
          ))}
        </div>
      ) : filtered.length ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-6">
          {filtered.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : (
        <div className="card p-12 text-center text-neutral-500 mt-6">
          No matching products found. Try clearing your search or filters.
        </div>
      )}
    </div>
  );
}

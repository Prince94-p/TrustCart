"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PRODUCT_CATEGORIES, ProductRecord } from "@/lib/types";
import ProductCard from "@/components/ProductCard";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { fuzzySearchProducts } from "@/lib/searchEngine";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Search, ShieldCheck, Sparkles } from "lucide-react";

const PAGE_SIZE = 8;

function MarketplaceContent() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category") || "All";
  const initialQuery = searchParams.get("q") || "";

  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [sellerFilter, setSellerFilter] = useState("All");
  const [priceFilter, setPriceFilter] = useState<"all" | "under500" | "500to1500" | "over1500">("all");
  const [trustFilter, setTrustFilter] = useState<"all" | "verified" | "partial" | "unverified" | "revoked">("all");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"latest" | "price-asc" | "price-desc" | "popular">("latest");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setCategory(searchParams.get("category") || "All");
    const qParam = searchParams.get("q");
    if (qParam !== null) setQuery(qParam);
  }, [searchParams]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetchJsonWithWakeup<{ products?: ProductRecord[] }>("/api/products", {
        signal: controller.signal,
      }),
      fetchJsonWithWakeup<{ productIds?: string[] }>("/api/wishlist", {
        signal: controller.signal,
      }).catch(() => ({ productIds: [] })),
    ])
      .then(([pData, wData]) => {
        setProducts(pData.products || []);
        setWishlistIds(new Set(wData.productIds || []));
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  const toggleWishlist = async (productId: string) => {
    try {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.info(data.error || "Sign in to save items to your wishlist");
        return;
      }
      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (data.wishlisted) {
          next.add(productId);
          toast.success("Added to wishlist");
        } else {
          next.delete(productId);
          toast.info("Removed from wishlist");
        }
        return next;
      });
    } catch {
      toast.error("Could not update wishlist");
    }
  };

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

  const searchOutput = useMemo(
    () => fuzzySearchProducts(query, products),
    [query, products]
  );

  const filtered = useMemo(() => {
    const baseList = query.trim() ? searchOutput.results : products;
    const list = baseList.filter((p) => {
      if (verifiedOnly && p.trustStatus !== "verified") return false;
      if (trustFilter !== "all" && p.trustStatus !== trustFilter) return false;
      if (category !== "All" && p.category !== category) return false;
      if (sellerFilter !== "All" && p.sellerName !== sellerFilter) return false;
      if (priceFilter === "under500" && p.inrPrice >= 500) return false;
      if (priceFilter === "500to1500" && (p.inrPrice < 500 || p.inrPrice > 1500)) return false;
      if (priceFilter === "over1500" && p.inrPrice <= 1500) return false;
      return true;
    });

    if (query.trim() && sortBy === "latest") {
      // Preserve fuzzy relevance ranking when searching unless user explicitly sorts by price/popularity
      return list;
    }

    return [...list].sort((a, b) => {
      if (sortBy === "price-asc") return a.inrPrice - b.inrPrice;
      if (sortBy === "price-desc") return b.inrPrice - a.inrPrice;
      if (sortBy === "popular") return b.rating * (b.reviewCount + 1) - a.rating * (a.reviewCount + 1);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [products, searchOutput, query, category, sellerFilter, priceFilter, trustFilter, verifiedOnly, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [query, category, sellerFilter, priceFilter, trustFilter, verifiedOnly, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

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
          {filtered.length} of {products.length} listings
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

        <select
          aria-label="Filter by trust status"
          value={trustFilter}
          onChange={(e) => setTrustFilter(e.target.value as typeof trustFilter)}
          className="rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-sm font-medium text-neutral-700 outline-none focus:border-blue-600"
        >
          <option value="all">All Trust States</option>
          <option value="verified">Verified</option>
          <option value="partial">Partially Verified</option>
          <option value="unverified">Unverified</option>
          <option value="revoked">Revoked</option>
        </select>

        <select
          aria-label="Sort products"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-sm font-medium text-neutral-700 outline-none focus:border-blue-600"
        >
          <option value="latest">Sort: Latest</option>
          <option value="popular">Sort: Popularity</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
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

      {/* Auto Spell Correction Banner */}
      {query.trim() && searchOutput.spellCorrection.wasCorrected && (
        <div className="mt-4 rounded-2xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-neutral-700">
            <Sparkles size={14} className="text-blue-600 shrink-0" />
            Showing results for{" "}
            <button
              type="button"
              onClick={() => setQuery(searchOutput.spellCorrection.correctedQuery)}
              className="font-bold text-blue-700 underline"
            >
              {searchOutput.spellCorrection.correctedQuery}
            </button>{" "}
            <span className="text-neutral-500">
              (auto-corrected from &ldquo;{searchOutput.spellCorrection.originalQuery}&rdquo;)
            </span>
          </span>
        </div>
      )}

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
      ) : paginated.length ? (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-6">
            {paginated.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                wishlisted={wishlistIds.has(p.id)}
                onToggleWishlist={toggleWishlist}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn btn-secondary !py-2 !px-4 text-xs disabled:opacity-40"
              >
                <ChevronLeft size={14} /> Previous
              </button>
              <span className="text-xs font-semibold text-neutral-600">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="btn btn-secondary !py-2 !px-4 text-xs disabled:opacity-40"
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="card p-12 text-center text-neutral-500 mt-6 space-y-3">
          <p>No matching products found. Try clearing your search or filters.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategory("All");
              setSellerFilter("All");
              setPriceFilter("all");
              setTrustFilter("all");
              setVerifiedOnly(false);
            }}
            className="btn btn-secondary text-xs"
          >
            Reset Filters
          </button>
        </div>
      )}
    </div>
  );
}

export default function MarketplacePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto py-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="card h-72 animate-pulse bg-neutral-100" />
          ))}
        </div>
      }
    >
      <MarketplaceContent />
    </Suspense>
  );
}

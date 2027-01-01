"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProductRecord } from "@/lib/types";
import { getSearchSuggestions } from "@/lib/searchEngine";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import SafeImage from "./SafeImage";
import TrustBadge from "./TrustBadge";
import { Search, Sparkles, Tag, TrendingUp, X } from "lucide-react";

export default function GlobalSearchBar() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || loaded) return;
    fetchJsonWithWakeup<{ products?: ProductRecord[] }>("/api/products")
      .then((d) => {
        setProducts(d.products || []);
        setLoaded(true);
      })
      .catch(() => {});
  }, [open, loaded]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [open]);

  const suggestions = useMemo(
    () => getSearchSuggestions(query, products),
    [query, products]
  );

  const goSearch = (qText: string) => {
    const trimmed = qText.trim();
    setOpen(false);
    if (!trimmed) {
      router.push("/marketplace");
      return;
    }
    router.push(`/marketplace?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div ref={containerRef} className="relative flex-1 max-w-sm hidden md:block">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          goSearch(suggestions.didYouMean || query);
        }}
        className="relative"
      >
        <Search
          size={14}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400"
        />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          placeholder="Search verified products, claims..."
          aria-label="Global product search"
          className="w-full rounded-full border border-neutral-200/90 bg-white/95 pl-9 pr-8 py-1.5 text-xs text-neutral-800 placeholder:text-neutral-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
          >
            <X size={13} />
          </button>
        )}
      </form>

      {open && (
        <div className="absolute left-0 right-0 mt-2 w-[420px] max-w-[90vw] rounded-2xl bg-white border border-neutral-200 shadow-2xl p-3.5 z-50 space-y-3">
          {suggestions.didYouMean && (
            <button
              type="button"
              onClick={() => {
                setQuery(suggestions.didYouMean!);
                goSearch(suggestions.didYouMean!);
              }}
              className="w-full rounded-xl bg-blue-50/80 border border-blue-200 px-3 py-2 text-left text-xs flex items-center gap-2 hover:bg-blue-100/70 transition"
            >
              <Sparkles size={13} className="text-blue-600 shrink-0" />
              <span>
                Did you mean{" "}
                <strong className="text-blue-700 underline">{suggestions.didYouMean}</strong>?
              </span>
            </button>
          )}

          {!query.trim() && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1">
                <TrendingUp size={11} /> Trending Searches
              </p>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.trendingQueries.map((tq) => (
                  <button
                    key={tq}
                    type="button"
                    onClick={() => {
                      setQuery(tq);
                      goSearch(tq);
                    }}
                    className="rounded-full bg-neutral-100 hover:bg-neutral-200 px-2.5 py-1 text-[11px] font-medium text-neutral-700 transition"
                  >
                    {tq}
                  </button>
                ))}
              </div>
            </div>
          )}

          {suggestions.categories.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1">
                <Tag size={11} /> Categories
              </p>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.categories.map((cat) => (
                  <Link
                    key={cat}
                    href={`/marketplace?category=${encodeURIComponent(cat)}`}
                    onClick={() => setOpen(false)}
                    className="rounded-full border border-neutral-200 bg-neutral-50 hover:bg-blue-50 hover:border-blue-200 px-2.5 py-1 text-[11px] font-semibold text-neutral-700 transition"
                  >
                    {cat}
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              {query.trim() ? "Matching Products" : "Popular Verified Listings"}
            </p>
            {suggestions.products.length > 0 ? (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {suggestions.products.map((p) => (
                  <Link
                    key={p.id}
                    href={`/product/${p.id}`}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 rounded-xl p-2 hover:bg-neutral-50 transition"
                  >
                    <div className="relative h-10 w-10 rounded-lg overflow-hidden bg-neutral-100 shrink-0">
                      <SafeImage src={p.imageUrl} alt={p.title} fill className="object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-neutral-900 truncate">{p.title}</p>
                      <p className="text-[11px] text-neutral-500 truncate">
                        {p.sellerName} · ₹{p.inrPrice.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <TrustBadge status={p.trustStatus} />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-xs text-neutral-500 py-3 text-center">
                No matching products found for &ldquo;{query}&rdquo;.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

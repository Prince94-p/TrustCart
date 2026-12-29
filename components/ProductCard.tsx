"use client";

import Link from "next/link";
import { ProductRecord } from "@/lib/types";
import { ArrowRight, CheckCircle2, Heart, Star } from "lucide-react";
import TrustBadge from "./TrustBadge";
import SafeImage from "./SafeImage";
import ShareProductButton from "./ShareProductButton";

interface ProductCardProps {
  product: ProductRecord;
  wishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
}

export default function ProductCard({
  product,
  wishlisted = false,
  onToggleWishlist,
}: ProductCardProps) {
  return (
    <Link
      href={`/product/${product.id}`}
      className="card group hover:shadow-md hover:border-blue-200 transition flex flex-col"
    >
      <div className="relative aspect-[4/3] bg-neutral-100 rounded-t-[19px]">
        <div className="absolute inset-0 overflow-hidden rounded-t-[19px]">
          <SafeImage
            src={product.imageUrl}
            alt={product.title}
            fill
            className="object-cover group-hover:scale-105 transition duration-300"
          />
        </div>
        <div className="absolute top-3 left-3">
          <TrustBadge status={product.trustStatus} />
        </div>
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          <ShareProductButton
            productId={product.id}
            productTitle={product.title}
            sellerName={product.sellerName}
            inrPrice={product.inrPrice}
            variant="icon"
          />
          {onToggleWishlist && (
            <button
              type="button"
              aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onToggleWishlist(product.id);
              }}
              className={`h-8 w-8 rounded-full flex items-center justify-center backdrop-blur-md border transition shadow-sm ${
                wishlisted
                  ? "bg-red-50/95 border-red-200 text-red-600"
                  : "bg-white/90 border-neutral-200 text-neutral-500 hover:text-red-500"
              }`}
            >
              <Heart size={14} className={wishlisted ? "fill-red-500" : ""} />
            </button>
          )}
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="uppercase tracking-wider text-neutral-400 font-semibold truncate">
              {product.category}
            </span>
            {product.sellerVerified && (
              <span className="inline-flex items-center gap-1 text-blue-600 font-semibold shrink-0">
                <CheckCircle2 size={11} /> Verified Seller
              </span>
            )}
          </div>
          <h3 className="font-bold text-neutral-900 mt-1.5 leading-snug group-hover:text-blue-700 transition">
            {product.title}
          </h3>
          <p className="text-xs text-neutral-500 mt-1">{product.sellerName}</p>
        </div>

        <div className="mt-4 pt-3 border-t border-neutral-100 space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-bold text-neutral-900">₹{product.inrPrice.toLocaleString("en-IN")}</span>
              <span className="text-[11px] text-neutral-400 ml-1.5">({product.pricePol.toFixed(3)} POL)</span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-700">
              <Star size={12} className="fill-neutral-900 text-neutral-900" />
              {product.rating.toFixed(1)}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] font-semibold text-blue-600">
            <span>{product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}</span>
            <span className="inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
              View Details <ArrowRight size={11} />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

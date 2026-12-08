"use client";

import Image from "next/image";
import Link from "next/link";
import { ProductRecord } from "@/lib/types";
import { CheckCircle2, Star } from "lucide-react";
import TrustBadge from "./TrustBadge";

export default function ProductCard({ product }: { product: ProductRecord }) {
  return (
    <Link
      href={`/product/${product.id}`}
      className="card overflow-hidden group hover:shadow-md hover:border-blue-200 transition flex flex-col"
    >
      <div className="relative aspect-[4/3] bg-neutral-100 overflow-hidden">
        <Image
          src={product.imageUrl}
          alt={product.title}
          fill
          unoptimized
          className="object-cover group-hover:scale-105 transition duration-300"
        />
        <div className="absolute top-3 left-3">
          <TrustBadge status={product.trustStatus} />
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

        <div className="flex items-center justify-between mt-4 pt-3 border-t border-neutral-100">
          <div>
            <span className="font-bold text-neutral-900">₹{product.inrPrice.toLocaleString("en-IN")}</span>
            <span className="text-[11px] text-neutral-400 ml-1.5">({product.pricePol.toFixed(3)} POL)</span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-700">
            <Star size={12} className="fill-neutral-900 text-neutral-900" />
            {product.rating.toFixed(1)}
          </span>
        </div>
      </div>
    </Link>
  );
}

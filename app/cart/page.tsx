"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ProductRecord } from "@/lib/types";
import SafeImage from "@/components/SafeImage";
import TrustBadge from "@/components/TrustBadge";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { toast } from "sonner";
import { ArrowRight, Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";

interface CartItem {
  id: string;
  productId: string;
  quantity: number;
  product: ProductRecord;
}

export default function CartPage() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadCart = () => {
    fetchJsonWithWakeup<{ items?: CartItem[] }>("/api/cart")
      .then((d) => setItems(d.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCart();
  }, []);

  const updateQty = async (productId: string, quantity: number) => {
    await fetch("/api/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, quantity }),
    });
    loadCart();
  };

  const removeItem = async (productId: string) => {
    await fetch(`/api/cart?productId=${encodeURIComponent(productId)}`, { method: "DELETE" });
    toast.info("Removed from cart");
    loadCart();
  };

  const totalInr = items.reduce((sum, i) => sum + i.product.inrPrice * i.quantity, 0);
  const totalPol = items.reduce((sum, i) => sum + i.product.pricePol * i.quantity, 0);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto py-8 space-y-4">
        <div className="card h-32 animate-pulse bg-neutral-100" />
        <div className="card h-32 animate-pulse bg-neutral-100" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Shopping Cart</p>
          <h1 className="text-3xl font-extrabold text-neutral-900 mt-1">Your Cart ({items.length})</h1>
        </div>
        <Link href="/marketplace" className="btn btn-secondary text-xs">
          Continue Shopping
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="card p-12 text-center space-y-3">
          <ShoppingCart size={32} className="mx-auto text-neutral-400" />
          <h2 className="text-lg font-bold text-neutral-900">Your cart is empty</h2>
          <p className="text-sm text-neutral-500">Explore verified products on the TrustCart marketplace.</p>
          <Link href="/marketplace" className="btn btn-primary bg-blue-600 hover:bg-blue-700 mt-2">
            Explore Marketplace <ArrowRight size={15} />
          </Link>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-3">
            {items.map((item) => (
              <div key={item.id} className="card p-4 flex flex-wrap sm:flex-nowrap items-center gap-4">
                <div className="relative h-20 w-20 rounded-2xl overflow-hidden bg-neutral-100 shrink-0">
                  <SafeImage src={item.product.imageUrl} alt={item.product.title} fill className="object-cover" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <TrustBadge status={item.product.trustStatus} />
                  </div>
                  <Link href={`/product/${item.product.id}`} className="font-bold text-neutral-900 hover:text-blue-600 block mt-1 truncate">
                    {item.product.title}
                  </Link>
                  <p className="text-xs text-neutral-500">{item.product.sellerName}</p>
                  <p className="text-sm font-bold text-neutral-900 mt-1">
                    ₹{item.product.inrPrice.toLocaleString("en-IN")}{" "}
                    <span className="text-xs font-normal text-neutral-400">({item.product.pricePol.toFixed(3)} POL)</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => updateQty(item.productId, item.quantity - 1)}
                    className="h-8 w-8 rounded-full border border-neutral-200 bg-white flex items-center justify-center hover:bg-neutral-50"
                  >
                    <Minus size={13} />
                  </button>
                  <span className="w-6 text-center text-sm font-bold">{item.quantity}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => updateQty(item.productId, item.quantity + 1)}
                    className="h-8 w-8 rounded-full border border-neutral-200 bg-white flex items-center justify-center hover:bg-neutral-50"
                  >
                    <Plus size={13} />
                  </button>
                </div>

                <button
                  type="button"
                  aria-label="Remove item"
                  onClick={() => removeItem(item.productId)}
                  className="p-2 text-neutral-400 hover:text-red-600 transition"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4 card p-6 space-y-4">
            <h2 className="font-bold text-lg text-neutral-900">Order Summary</h2>
            <div className="space-y-2 text-sm border-b border-neutral-200 pb-4">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span>₹{totalInr.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>Escrow POL Total</span>
                <span className="font-mono font-semibold text-blue-700">{totalPol.toFixed(3)} POL</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>Shipping</span>
                <span className="text-emerald-600 font-semibold">Free</span>
              </div>
            </div>
            <div className="flex justify-between font-extrabold text-base text-neutral-900">
              <span>Total</span>
              <span>₹{totalInr.toLocaleString("en-IN")}</span>
            </div>
            <Link href="/checkout" className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full">
              Proceed to Checkout <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

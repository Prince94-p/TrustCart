"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { PRODUCT_CATEGORIES, ProductRecord } from "@/lib/types";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Save } from "lucide-react";

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(PRODUCT_CATEGORIES[0]);
  const [pricePol, setPricePol] = useState("0.01");
  const [inrPrice, setInrPrice] = useState("200");
  const [stock, setStock] = useState("10");
  const [imageUrl, setImageUrl] = useState("");
  const [status, setStatus] = useState<"published" | "draft">("published");

  useEffect(() => {
    fetchJsonWithWakeup<{ product?: ProductRecord }>(`/api/products/${encodeURIComponent(id)}`)
      .then((d) => {
        const p = d.product;
        if (!p) return;
        setTitle(p.title);
        setDescription(p.description);
        setCategory(p.category);
        setPricePol(String(p.pricePol));
        setInrPrice(String(p.inrPrice));
        setStock(String(p.stock));
        setImageUrl(p.imageUrl);
        setStatus(p.status);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          category,
          pricePol: Number(pricePol),
          inrPrice: Number(inrPrice),
          stock: Number(stock),
          imageUrl,
          status,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed to update product");
      toast.success("Product updated!");
      router.push("/seller/products");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save changes");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="max-w-3xl mx-auto py-8 card h-64 animate-pulse bg-neutral-100" />;
  }

  return (
    <div className="max-w-3xl mx-auto py-6 space-y-6">
      <Link href="/seller/products" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={15} /> Back to My Products
      </Link>

      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold text-neutral-900">Edit Product</h1>
        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Product Title *</label>
            <input className="field" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Category</label>
              <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Listing Status</label>
              <select className="field" value={status} onChange={(e) => setStatus(e.target.value as "published" | "draft")}>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Price (INR)</label>
              <input type="number" min="1" className="field" required value={inrPrice} onChange={(e) => setInrPrice(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Escrow POL (≤0.05)</label>
              <input type="number" step="0.001" min="0.001" max="0.05" className="field" required value={pricePol} onChange={(e) => setPricePol(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Stock</label>
              <input type="number" min="0" className="field" required value={stock} onChange={(e) => setStock(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Image URL</label>
            <input className="field" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Description *</label>
            <textarea rows={4} className="field" required value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <button type="submit" disabled={saving} className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full disabled:opacity-60">
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            Save Changes
          </button>
        </form>
      </div>
    </div>
  );
}

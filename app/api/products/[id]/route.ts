import { NextRequest, NextResponse } from "next/server";
import { getDb, getProductById } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const product = await getProductById(params.id);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({ product });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch product" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const existing = await getProductById(params.id);
    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    if (
      session.role !== "admin" &&
      existing.sellerWallet.toLowerCase() !== session.walletAddress.toLowerCase()
    ) {
      return NextResponse.json({ error: "Forbidden: not the product owner" }, { status: 403 });
    }

    const body = (await req.json()) as {
      title?: string;
      description?: string;
      category?: string;
      pricePol?: number;
      inrPrice?: number;
      stock?: number;
      imageUrl?: string;
      status?: "published" | "draft";
    };

    if (body.pricePol !== undefined) {
      const p = Number(body.pricePol);
      if (!Number.isFinite(p) || p <= 0 || p > 0.05) {
        return NextResponse.json({ error: "Price must be between 0.001 and 0.05 POL" }, { status: 400 });
      }
    }
    if (body.stock !== undefined && (!Number.isFinite(Number(body.stock)) || Number(body.stock) < 0)) {
      return NextResponse.json({ error: "Stock must be 0 or greater" }, { status: 400 });
    }
    if (body.imageUrl !== undefined && body.imageUrl.trim()) {
      const img = body.imageUrl.trim();
      if (!img.startsWith("https://") && !img.startsWith("http://") && !img.startsWith("/")) {
        return NextResponse.json({ error: "Invalid image URL protocol" }, { status: 400 });
      }
    }

    const db = getDb();
    db.prepare(
      `UPDATE products
       SET title = COALESCE(?, title),
           description = COALESCE(?, description),
           category = COALESCE(?, category),
           price_pol = COALESCE(?, price_pol),
           inr_price = COALESCE(?, inr_price),
           stock = COALESCE(?, stock),
           status = COALESCE(?, status)
       WHERE id = ?`
    ).run(
      body.title?.trim() ?? null,
      body.description?.trim() ?? null,
      body.category?.trim() ?? null,
      body.pricePol !== undefined ? Number(body.pricePol) : null,
      body.inrPrice !== undefined ? Math.round(Number(body.inrPrice)) : null,
      body.stock !== undefined ? Math.round(Number(body.stock)) : null,
      body.status ?? null,
      params.id
    );

    if (body.imageUrl?.trim()) {
      db.prepare("UPDATE product_images SET image_url = ? WHERE product_id = ? AND sort_order = 0").run(
        body.imageUrl.trim(),
        params.id
      );
    }

    const updated = await getProductById(params.id);
    return NextResponse.json({ product: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update product" },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const existing = await getProductById(params.id);
    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    if (
      session.role !== "admin" &&
      existing.sellerWallet.toLowerCase() !== session.walletAddress.toLowerCase()
    ) {
      return NextResponse.json({ error: "Forbidden: not the product owner" }, { status: 403 });
    }

    const db = getDb();
    db.prepare("DELETE FROM products WHERE id = ?").run(params.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete product" },
      { status: 500 }
    );
  }
}

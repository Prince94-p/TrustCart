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
      pricePol?: number;
      status?: "published" | "draft";
    };

    const db = getDb();
    db.prepare(
      `UPDATE products
       SET title = COALESCE(?, title),
           description = COALESCE(?, description),
           price_pol = COALESCE(?, price_pol),
           status = COALESCE(?, status)
       WHERE id = ?`
    ).run(
      body.title?.trim() ?? null,
      body.description?.trim() ?? null,
      body.pricePol ?? null,
      body.status ?? null,
      params.id
    );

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

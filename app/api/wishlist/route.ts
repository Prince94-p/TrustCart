import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getAllProducts, getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ productIds: [], products: [] });
    }

    const db = getDb();
    const rows = db
      .prepare("SELECT product_id FROM wishlists WHERE user_id = ? ORDER BY created_at DESC")
      .all(session.id) as { product_id: string }[];
    const productIds = rows.map((r) => r.product_id);

    const includeFull = req.nextUrl.searchParams.get("full") === "true";
    if (!includeFull) {
      return NextResponse.json({ productIds });
    }

    const allProducts = await getAllProducts(false, null);
    const idSet = new Set(productIds);
    const products = allProducts.filter((p) => idSet.has(p.id));
    return NextResponse.json({ productIds, products });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load wishlist" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Please sign in to save items to your wishlist" }, { status: 401 });
    }

    const body = (await req.json()) as { productId?: string };
    const productId = body.productId?.trim();
    if (!productId) {
      return NextResponse.json({ error: "productId is required" }, { status: 400 });
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT id FROM wishlists WHERE user_id = ? AND product_id = ?")
      .get(session.id, productId) as { id: string } | undefined;

    if (existing) {
      db.prepare("DELETE FROM wishlists WHERE id = ?").run(existing.id);
      return NextResponse.json({ wishlisted: false });
    }

    db.prepare(
      "INSERT INTO wishlists (id, user_id, product_id, created_at) VALUES (?, ?, ?, ?)"
    ).run(`wl-${crypto.randomUUID().slice(0, 8)}`, session.id, productId, new Date().toISOString());

    return NextResponse.json({ wishlisted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update wishlist" },
      { status: 500 }
    );
  }
}

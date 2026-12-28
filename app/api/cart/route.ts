import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getAllProducts, getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ items: [] });
    }

    const db = getDb();
    const rows = db
      .prepare("SELECT id, product_id, quantity, created_at FROM cart_items WHERE user_id = ? ORDER BY created_at DESC")
      .all(session.id) as { id: string; product_id: string; quantity: number; created_at: string }[];

    const allProducts = await getAllProducts(false, null);
    const productMap = new Map(allProducts.map((p) => [p.id, p]));

    const items = rows
      .map((r) => {
        const product = productMap.get(r.product_id);
        if (!product) return null;
        return {
          id: r.id,
          productId: r.product_id,
          quantity: r.quantity,
          product,
        };
      })
      .filter(Boolean);

    return NextResponse.json({ items });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load cart" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Please sign in to add items to your cart" }, { status: 401 });
    }

    const body = (await req.json()) as { productId?: string; quantity?: number };
    const productId = body.productId?.trim();
    const qty = Math.max(1, Math.min(10, Number(body.quantity) || 1));
    if (!productId) {
      return NextResponse.json({ error: "productId is required" }, { status: 400 });
    }

    const db = getDb();
    const prod = db.prepare("SELECT id FROM products WHERE id = ?").get(productId);
    if (!prod) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const existing = db
      .prepare("SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ?")
      .get(session.id, productId) as { id: string; quantity: number } | undefined;

    if (existing) {
      const nextQty = Math.min(10, existing.quantity + qty);
      db.prepare("UPDATE cart_items SET quantity = ? WHERE id = ?").run(nextQty, existing.id);
    } else {
      db.prepare(
        "INSERT INTO cart_items (id, user_id, product_id, quantity, created_at) VALUES (?, ?, ?, ?, ?)"
      ).run(`cart-${crypto.randomUUID().slice(0, 8)}`, session.id, productId, qty, new Date().toISOString());
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to add to cart" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = (await req.json()) as { productId?: string; quantity?: number };
    const productId = body.productId?.trim();
    const qty = Number(body.quantity);
    if (!productId || !Number.isFinite(qty)) {
      return NextResponse.json({ error: "productId and quantity are required" }, { status: 400 });
    }

    const db = getDb();
    if (qty <= 0) {
      db.prepare("DELETE FROM cart_items WHERE user_id = ? AND product_id = ?").run(session.id, productId);
    } else {
      db.prepare("UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?").run(
        Math.min(10, Math.round(qty)),
        session.id,
        productId
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update cart" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const productId = req.nextUrl.searchParams.get("productId");
    const db = getDb();
    if (productId) {
      db.prepare("DELETE FROM cart_items WHERE user_id = ? AND product_id = ?").run(session.id, productId);
    } else {
      db.prepare("DELETE FROM cart_items WHERE user_id = ?").run(session.id);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to remove item" },
      { status: 500 }
    );
  }
}

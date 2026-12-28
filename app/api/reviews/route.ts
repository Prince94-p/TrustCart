import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await ensureSeeded();
    const productId = req.nextUrl.searchParams.get("productId")?.trim();
    if (!productId) {
      return NextResponse.json({ error: "productId is required" }, { status: 400 });
    }

    const db = getDb();
    const reviews = db
      .prepare(
        "SELECT id, product_id, author_name, rating, comment, is_demo, created_at FROM reviews WHERE product_id = ? ORDER BY created_at DESC"
      )
      .all(productId);

    return NextResponse.json({ reviews });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load reviews" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Please sign in to submit a review" }, { status: 401 });
    }

    const body = (await req.json()) as {
      productId?: string;
      rating?: number;
      comment?: string;
    };
    const productId = body.productId?.trim();
    const rating = Number(body.rating);
    const comment = body.comment?.trim();

    if (!productId || !Number.isInteger(rating) || rating < 1 || rating > 5 || !comment) {
      return NextResponse.json(
        { error: "productId, rating (1-5), and comment are required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const product = db.prepare("SELECT id FROM products WHERE id = ?").get(productId);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const now = new Date().toISOString();
    const id = `rev-${crypto.randomUUID().slice(0, 8)}`;

    db.transaction(() => {
      db.prepare(
        "INSERT INTO reviews (id, product_id, user_id, author_name, rating, comment, is_demo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      ).run(id, productId, session.id, session.displayName, rating, comment, session.isDemo ? 1 : 0, now);

      const stats = db
        .prepare("SELECT AVG(rating) as avg_rating, COUNT(*) as cnt FROM reviews WHERE product_id = ?")
        .get(productId) as { avg_rating: number; cnt: number };
      if (stats.cnt > 0) {
        db.prepare("UPDATE products SET rating = ?, review_count = ? WHERE id = ?").run(
          Number(stats.avg_rating.toFixed(1)),
          stats.cnt,
          productId
        );
      }
    })();

    return NextResponse.json(
      {
        review: {
          id,
          product_id: productId,
          author_name: session.displayName,
          rating,
          comment,
          is_demo: session.isDemo ? 1 : 0,
          created_at: now,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit review" },
      { status: 500 }
    );
  }
}

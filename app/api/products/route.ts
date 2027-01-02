import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getAllProducts, getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { sanitizeSafeUrl } from "@/lib/security";
import { ClaimVerificationState, ProductCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const includeDrafts = req.nextUrl.searchParams.get("includeDrafts") === "true";
    const session = getSessionUser();
    const products = await getAllProducts(includeDrafts, session?.id ?? null);
    return NextResponse.json({ products });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load products" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required (SIWE or Demo Seller)" }, { status: 401 });
    }

    const body = (await req.json()) as {
      title?: string;
      description?: string;
      category?: ProductCategory;
      pricePol?: number;
      inrPrice?: number;
      imageUrl?: string;
      status?: "published" | "draft";
      claims?: { claimText: string; status: ClaimVerificationState; reason: string; credentialId?: string | null }[];
      aiReport?: { engine: string; overallRisk: "low" | "medium" | "high"; summary: string; reportJson: Record<string, unknown> };
    };

    if (!body.title?.trim() || !body.description?.trim()) {
      return NextResponse.json({ error: "Product title and description are required" }, { status: 400 });
    }
    const pricePol = Number(body.pricePol);
    if (!Number.isFinite(pricePol) || pricePol <= 0 || pricePol > 0.05) {
      return NextResponse.json({ error: "Price must be between 0.001 and 0.05 POL" }, { status: 400 });
    }

    const db = getDb();
    const now = new Date().toISOString();
    const productId = `prod-${crypto.randomUUID().slice(0, 8)}`;
    const inrPrice = Number(body.inrPrice) > 0 ? Math.round(Number(body.inrPrice)) : Math.round(pricePol * 20000);
    const listingStatus = body.status === "draft" ? "draft" : "published";
    const ephemeralUserId = session.isDemo ? session.id : null;
    const claims = Array.isArray(body.claims) ? body.claims : [];

    // Validate any referenced credential_id values before inserting
    for (const c of claims) {
      if (c.credentialId) {
        const credExists = db.prepare("SELECT id FROM credentials WHERE id = ?").get(c.credentialId);
        if (!credExists) {
          return NextResponse.json(
            { error: `Referenced credentialId '${c.credentialId}' does not exist in credentials` },
            { status: 400 }
          );
        }
      }
    }

    const createProductTx = db.transaction(() => {
      // Ensure the session user exists in users before referencing users(id)
      const existingUser = db
        .prepare("SELECT id FROM users WHERE id = ? OR lower(wallet_address) = lower(?)")
        .get(session.id, session.walletAddress) as { id: string } | undefined;

      const resolvedUserId = existingUser?.id || session.id;
      if (!existingUser) {
        db.prepare(
          `INSERT INTO users (id, wallet_address, did, role, display_name, is_demo, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(
          resolvedUserId,
          session.walletAddress,
          session.did,
          session.role,
          session.displayName,
          session.isDemo ? 1 : 0,
          now
        );
      }

      // Resolve seller_id from seller_profiles.id (not users.id)
      let sellerRow = db
        .prepare("SELECT id FROM seller_profiles WHERE user_id = ?")
        .get(resolvedUserId) as { id: string } | undefined;

      if (!sellerRow) {
        const sellerId = `seller-${crypto.randomUUID().slice(0, 8)}`;
        db.prepare(
          "INSERT INTO seller_profiles (id, user_id, shop_name, location, description, verified, rating, created_at) VALUES (?, ?, ?, ?, ?, 0, 4.5, ?)"
        ).run(sellerId, resolvedUserId, session.displayName, "India", "Independent TrustCart seller.", now);
        sellerRow = { id: sellerId };
      }

      db.prepare(
        `INSERT INTO products (id, seller_id, title, description, category, price_pol, inr_price, stock, rating, review_count, status, ephemeral_user_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 25, 4.8, 1, ?, ?, ?)`
      ).run(
        productId,
        sellerRow.id,
        body.title!.trim(),
        body.description!.trim(),
        body.category || "Other Products",
        pricePol,
        inrPrice,
        listingStatus,
        ephemeralUserId,
        now
      );

      const safeImg =
        sanitizeSafeUrl(body.imageUrl, { allowRelative: true, allowImageDataUrl: true }) ||
        "https://images.unsplash.com/photo-1587049352851-8d4e89133924?w=900";
      db.prepare("INSERT INTO product_images (id, product_id, image_url, sort_order) VALUES (?, ?, ?, 0)").run(
        `img-${productId}`,
        productId,
        safeImg
      );

      claims.forEach((c, idx) => {
        db.prepare(
          "INSERT INTO product_claims (id, product_id, claim_text, status, reason, credential_id) VALUES (?, ?, ?, ?, ?, ?)"
        ).run(
          `clm-${productId}-${idx}`,
          productId,
          c.claimText,
          c.status,
          c.reason,
          c.credentialId || null
        );
      });

      if (body.aiReport) {
        db.prepare(
          "INSERT INTO verification_reports (id, product_id, engine, overall_risk, summary, report_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
        ).run(
          `rep-${productId}`,
          productId,
          body.aiReport.engine,
          body.aiReport.overallRisk,
          body.aiReport.summary,
          JSON.stringify(body.aiReport.reportJson),
          now
        );
      }
    });

    createProductTx();

    return NextResponse.json({ id: productId }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create product" },
      { status: 500 }
    );
  }
}

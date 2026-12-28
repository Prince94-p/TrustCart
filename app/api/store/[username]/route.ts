import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getAllProducts, getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { username: string } }
) {
  try {
    await ensureSeeded();
    const key = decodeURIComponent(params.username || "").trim().toLowerCase();
    const db = getDb();

    const sellers = db
      .prepare(
        `SELECT sp.id as seller_id, sp.shop_name, sp.location, sp.description, sp.verified, sp.rating, sp.created_at,
                u.id as user_id, u.wallet_address, u.did, u.display_name
         FROM seller_profiles sp
         JOIN users u ON u.id = sp.user_id`
      )
      .all() as {
      seller_id: string;
      shop_name: string;
      location: string;
      description: string;
      verified: number;
      rating: number;
      created_at: string;
      user_id: string;
      wallet_address: string;
      did: string;
      display_name: string;
    }[];

    const matched = sellers.find(
      (s) =>
        s.seller_id.toLowerCase() === key ||
        s.user_id.toLowerCase() === key ||
        s.wallet_address.toLowerCase() === key ||
        slugify(s.shop_name) === key ||
        slugify(s.display_name) === key
    );

    if (!matched) {
      return NextResponse.json({ error: "Seller store not found" }, { status: 404 });
    }

    const allProducts = await getAllProducts(false, null);
    const products = allProducts.filter((p) => p.sellerId === matched.seller_id);

    const credentials = db
      .prepare(
        `SELECT c.id, c.credential_type, c.name, c.issuer_name, c.issued_at, c.expires_at,
                CASE WHEN cr.credential_id IS NOT NULL THEN 1 ELSE 0 END as revoked
         FROM credentials c
         LEFT JOIN credential_revocations cr ON cr.credential_id = c.id
         WHERE LOWER(c.holder_did) = LOWER(?)
         ORDER BY c.issued_at DESC`
      )
      .all(matched.did);

    return NextResponse.json({
      store: {
        sellerId: matched.seller_id,
        shopName: matched.shop_name,
        location: matched.location,
        description: matched.description,
        verified: Boolean(matched.verified),
        rating: matched.rating,
        walletAddress: matched.wallet_address,
        did: matched.did,
        createdAt: matched.created_at,
      },
      products,
      credentials,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load seller store" },
      { status: 500 }
    );
  }
}

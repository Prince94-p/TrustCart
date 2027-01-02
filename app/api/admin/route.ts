import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getAllCredentials, getAllOrders, getAllProducts, getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { toDidPkh } from "@/lib/vc";
import { isSafeExternalUrl } from "@/lib/security";

export const dynamic = "force-dynamic";

function assertAdmin() {
  const session = getSessionUser();
  if (!session) {
    return { error: NextResponse.json({ error: "Authentication required" }, { status: 401 }) };
  }
  if (session.role !== "admin") {
    return { error: NextResponse.json({ error: "Forbidden: Admin role required" }, { status: 403 }) };
  }
  return { session };
}

async function fetchAmoySyncStatus() {
  const rpcUrl = process.env.NEXT_PUBLIC_AMOY_RPC_URL || "https://rpc-amoy.polygon.technology/";
  if (!isSafeExternalUrl(rpcUrl)) {
    return { connected: false, chainId: 80002, blockNumber: null, rpcUrl, error: "Blocked unsafe RPC URL" };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }),
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    if (!res.ok) {
      return { connected: false, chainId: 80002, blockNumber: null, rpcUrl, error: `RPC HTTP ${res.status}` };
    }
    const json = (await res.json()) as { result?: string; error?: { message?: string } };
    if (!json.result) {
      return {
        connected: false,
        chainId: 80002,
        blockNumber: null,
        rpcUrl,
        error: json.error?.message || "Invalid RPC response",
      };
    }
    return {
      connected: true,
      chainId: 80002,
      blockNumber: parseInt(json.result, 16),
      rpcUrl,
      error: null,
    };
  } catch (err) {
    return {
      connected: false,
      chainId: 80002,
      blockNumber: null,
      rpcUrl,
      error: err instanceof Error ? err.message : "Sync Error",
    };
  }
}

export async function GET(req: NextRequest) {
  const auth = assertAdmin();
  if (auth.error) return auth.error;

  await ensureSeeded();
  const db = getDb();

  const requestedSellerId = req.nextUrl.searchParams.get("sellerId");

  const users = db
    .prepare("SELECT id, wallet_address, did, role, display_name, email, is_demo, created_at FROM users")
    .all() as {
      id: string;
      wallet_address: string;
      did: string;
      role: string;
      display_name: string;
      email: string | null;
      is_demo: number;
      created_at: string;
    }[];

  const sellerRows = db
    .prepare(
      `SELECT sp.id as seller_id, sp.user_id, sp.shop_name, sp.location, sp.description, sp.verified, sp.rating, sp.created_at,
              u.wallet_address, u.did, u.display_name, u.email
       FROM seller_profiles sp
       JOIN users u ON sp.user_id = u.id
       ORDER BY sp.verified DESC, sp.created_at ASC`
    )
    .all() as {
      seller_id: string;
      user_id: string;
      shop_name: string;
      location: string;
      description: string;
      verified: number;
      rating: number;
      created_at: string;
      wallet_address: string;
      did: string;
      display_name: string;
      email: string | null;
    }[];

  const sellers = sellerRows.map((s) => ({
    sellerId: s.seller_id,
    userId: s.user_id,
    shopName: s.shop_name,
    location: s.location,
    description: s.description,
    verified: Boolean(s.verified),
    rating: Number(s.rating),
    walletAddress: s.wallet_address,
    did: s.did,
    displayName: s.display_name,
    email: s.email,
    createdAt: s.created_at,
  }));

  const issuers = db.prepare("SELECT * FROM credential_issuers ORDER BY created_at DESC").all();
  const activities = db.prepare("SELECT * FROM admin_activity ORDER BY created_at DESC LIMIT 30").all();
  const products = await getAllProducts(true, null, true);
  const credentials = await getAllCredentials();
  const rawOrders = await getAllOrders(null, true);

  const newestCreatedProduct = products.find((p) => p.id.startsWith("prod-"));
  const connectedSeller =
    (requestedSellerId ? sellers.find((s) => s.sellerId === requestedSellerId) : null) ||
    (newestCreatedProduct ? sellers.find((s) => s.sellerId === newestCreatedProduct.sellerId) : null) ||
    sellers.find((s) => s.shopName.toLowerCase().includes("meera")) ||
    sellers[0] ||
    null;

  const userByWallet = new Map<string, string>();
  for (const u of users) {
    userByWallet.set(u.wallet_address.toLowerCase(), u.display_name);
  }

  const orders = rawOrders.map((o) => ({
    ...o,
    buyerName: userByWallet.get(o.buyerWallet.toLowerCase()) || null,
  }));

  const blockchain = await fetchAmoySyncStatus();

  return NextResponse.json({
    session: auth.session,
    syncedAt: new Date().toISOString(),
    blockchain,
    connectedSeller,
    sellers,
    stats: {
      totalUsers: users.length,
      totalSellers: users.filter((u) => u.role === "seller").length,
      totalBuyers: users.filter((u) => u.role === "buyer").length,
      totalProducts: products.length,
      verifiedProducts: products.filter((p) => p.trustStatus === "verified").length,
      pendingCredentials: credentials.filter((c) => !c.revoked && c.isDemo).length,
      revokedCredentials: credentials.filter((c) => c.revoked).length,
      totalIssuers: issuers.length,
      totalOrders: orders.length,
    },
    products,
    orders,
    users,
    issuers,
    credentials,
    activities,
  });
}

export async function POST(req: NextRequest) {
  const auth = assertAdmin();
  if (auth.error) return auth.error;

  await ensureSeeded();
  const db = getDb();
  const body = (await req.json()) as {
    action?: "add_issuer" | "toggle_issuer" | "verify_seller";
    name?: string;
    walletAddress?: string;
    issuerId?: string;
    sellerId?: string;
  };

  const now = new Date().toISOString();

  if (body.action === "add_issuer") {
    if (!body.name?.trim() || !body.walletAddress?.trim()) {
      return NextResponse.json({ error: "Issuer name and walletAddress are required" }, { status: 400 });
    }
    const id = `issuer-${crypto.randomUUID().slice(0, 6)}`;
    const did = toDidPkh(body.walletAddress.trim(), 80002);
    db.prepare(
      "INSERT INTO credential_issuers (id, name, issuer_did, wallet_address, active, created_at) VALUES (?, ?, ?, ?, 1, ?)"
    ).run(id, body.name.trim(), did, body.walletAddress.trim(), now);

    db.prepare(
      "INSERT INTO admin_activity (id, actor_wallet, action, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(
      `act-${crypto.randomUUID().slice(0, 8)}`,
      auth.session.walletAddress,
      "ISSUER_ADDED",
      id,
      `Registered issuer ${body.name.trim()} (${did})`,
      now
    );

    return NextResponse.json({ id, did }, { status: 201 });
  }

  if (body.action === "toggle_issuer" && body.issuerId) {
    db.prepare("UPDATE credential_issuers SET active = CASE WHEN active = 1 THEN 0 ELSE 1 END WHERE id = ?").run(
      body.issuerId
    );
    db.prepare(
      "INSERT INTO admin_activity (id, actor_wallet, action, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(
      `act-${crypto.randomUUID().slice(0, 8)}`,
      auth.session.walletAddress,
      "ISSUER_TOGGLED",
      body.issuerId,
      `Toggled active state for issuer ${body.issuerId}`,
      now
    );
    return NextResponse.json({ ok: true });
  }

  if (body.action === "verify_seller" && body.sellerId) {
    const existing = db
      .prepare("SELECT id, shop_name, verified FROM seller_profiles WHERE id = ?")
      .get(body.sellerId) as { id: string; shop_name: string; verified: number } | undefined;
    if (!existing) {
      return NextResponse.json({ error: "Seller not found" }, { status: 404 });
    }
    const nextVerified = existing.verified ? 0 : 1;
    db.prepare("UPDATE seller_profiles SET verified = ? WHERE id = ?").run(nextVerified, body.sellerId);
    db.prepare(
      "INSERT INTO admin_activity (id, actor_wallet, action, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(
      `act-${crypto.randomUUID().slice(0, 8)}`,
      auth.session.walletAddress,
      nextVerified ? "SELLER_VERIFIED" : "SELLER_UNVERIFIED",
      body.sellerId,
      `${nextVerified ? "Verified" : "Unverified"} seller ${existing.shop_name}`,
      now
    );
    return NextResponse.json({ ok: true, verified: Boolean(nextVerified) });
  }

  return NextResponse.json({ error: "Unsupported admin action" }, { status: 400 });
}

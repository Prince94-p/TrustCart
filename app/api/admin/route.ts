import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getAllCredentials, getAllOrders, getAllProducts, getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { toDidPkh } from "@/lib/vc";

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

export async function GET() {
  const auth = assertAdmin();
  if (auth.error) return auth.error;

  await ensureSeeded();
  const db = getDb();
  const users = db.prepare("SELECT id, wallet_address, did, role, display_name, is_demo, created_at FROM users").all();
  const issuers = db.prepare("SELECT * FROM credential_issuers ORDER BY created_at DESC").all();
  const activities = db.prepare("SELECT * FROM admin_activity ORDER BY created_at DESC LIMIT 30").all();
  const products = await getAllProducts(true);
  const credentials = await getAllCredentials();
  const orders = await getAllOrders();

  return NextResponse.json({
    stats: {
      totalUsers: users.length,
      totalSellers: users.filter((u: unknown) => (u as { role: string }).role === "seller").length,
      totalBuyers: users.filter((u: unknown) => (u as { role: string }).role === "buyer").length,
      totalProducts: products.length,
      verifiedProducts: products.filter((p) => p.trustStatus === "verified").length,
      pendingCredentials: credentials.filter((c) => !c.revoked && c.isDemo).length,
      revokedCredentials: credentials.filter((c) => c.revoked).length,
      totalIssuers: issuers.length,
      totalOrders: orders.length,
    },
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
    action?: "add_issuer" | "toggle_issuer";
    name?: string;
    walletAddress?: string;
    issuerId?: string;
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

  return NextResponse.json({ error: "Unsupported admin action" }, { status: 400 });
}

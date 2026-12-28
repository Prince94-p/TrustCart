import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getAllOrders, getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const ALLOWED_ESCROW_STATUSES = new Set(["SHIPPED", "DELIVERED", "REFUNDED", "DISPUTED"]);

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = getSessionUser();
    const orders = await getAllOrders(session?.id ?? null);
    const order = orders.find((o) => o.id === params.id);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    const db = getDb();
    const history = db
      .prepare("SELECT * FROM escrow_transactions WHERE order_id = ? ORDER BY created_at ASC")
      .all(order.id);
    return NextResponse.json({ order, history });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load order" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = (await req.json()) as {
      escrowStatus?: "SHIPPED" | "DELIVERED" | "REFUNDED" | "DISPUTED";
      txHash?: string;
      trackingId?: string;
      shippingCarrier?: string;
    };

    if (!body.escrowStatus || !ALLOWED_ESCROW_STATUSES.has(body.escrowStatus)) {
      return NextResponse.json({ error: "Valid escrowStatus is required" }, { status: 400 });
    }

    const db = getDb();
    const existing = db.prepare("SELECT * FROM orders WHERE id = ?").get(params.id) as
      | {
          id: string;
          escrow_status: string;
          buyer_wallet: string;
          seller_wallet: string;
          amount_pol: number;
          payment_mode: string;
          ephemeral_user_id: string | null;
        }
      | undefined;

    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (session.role !== "admin") {
      const linkedWallets = db
        .prepare("SELECT wallet_address FROM wallet_accounts WHERE user_id = ?")
        .all(session.id) as { wallet_address: string }[];
      const walletSet = new Set([
        session.walletAddress.toLowerCase(),
        ...linkedWallets.map((w) => w.wallet_address.toLowerCase()),
      ]);

      const isBuyer =
        walletSet.has(existing.buyer_wallet.toLowerCase()) || existing.ephemeral_user_id === session.id;
      const isSeller = walletSet.has(existing.seller_wallet.toLowerCase());

      if (body.escrowStatus === "SHIPPED" && !isSeller) {
        return NextResponse.json(
          { error: "Forbidden: only the seller can mark this order as shipped" },
          { status: 403 }
        );
      }
      if (body.escrowStatus !== "SHIPPED" && !isBuyer) {
        return NextResponse.json(
          { error: "Forbidden: only the buyer can update delivery or dispute status" },
          { status: 403 }
        );
      }
    }

    const now = new Date().toISOString();
    const txHash = body.txHash?.trim() || `0x${crypto.randomBytes(32).toString("hex")}`;

    const trackingId = body.trackingId?.trim() || null;
    const shippingCarrier = body.shippingCarrier?.trim() || null;

    db.prepare(
      "UPDATE orders SET escrow_status = ?, tx_hash = ?, tracking_id = COALESCE(?, tracking_id), shipping_carrier = COALESCE(?, shipping_carrier), updated_at = ? WHERE id = ?"
    ).run(body.escrowStatus, txHash, trackingId, shippingCarrier, now, existing.id);

    db.prepare(
      `INSERT INTO escrow_transactions (id, order_id, action, actor_wallet, amount_pol, payment_mode, tx_hash, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      `etx-${crypto.randomUUID().slice(0, 8)}`,
      existing.id,
      `ESCROW_${body.escrowStatus}`,
      session.walletAddress || existing.buyer_wallet,
      existing.amount_pol,
      existing.payment_mode,
      txHash,
      now
    );

    return NextResponse.json({ ok: true, id: existing.id, escrowStatus: body.escrowStatus, txHash });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update order" },
      { status: 500 }
    );
  }
}

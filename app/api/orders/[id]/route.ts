import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getAllOrders, getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { verifyOnChainEscrowTx } from "@/lib/onchainVerify";

export const dynamic = "force-dynamic";

const ALLOWED_ESCROW_STATUSES = new Set(["SHIPPED", "DELIVERED", "REFUNDED", "DISPUTED", "CANCELLED"]);

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const orders = await getAllOrders(session.id);
    const order = orders.find((o) => o.id === params.id);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const db = getDb();
    if (session.role !== "admin") {
      const linkedWallets = db
        .prepare("SELECT wallet_address FROM wallet_accounts WHERE user_id = ?")
        .all(session.id) as { wallet_address: string }[];
      const walletSet = new Set([
        session.walletAddress.toLowerCase(),
        ...linkedWallets.map((w) => w.wallet_address.toLowerCase()),
      ]);
      const isParticipant =
        walletSet.has(order.buyerWallet.toLowerCase()) ||
        walletSet.has(order.sellerWallet.toLowerCase());
      if (!isParticipant) {
        return NextResponse.json({ error: "Forbidden: not authorized to view this order" }, { status: 403 });
      }
    }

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
      escrowStatus?: "SHIPPED" | "DELIVERED" | "REFUNDED" | "DISPUTED" | "CANCELLED";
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
    const submittedTxHash = body.txHash?.trim();

    if (existing.escrow_status === "DELIVERED" && body.escrowStatus === "DELIVERED") {
      return NextResponse.json(
        { error: "Escrow has already been released for this order." },
        { status: 409 }
      );
    }

    if (body.escrowStatus === "CANCELLED" && existing.escrow_status !== "FUNDED") {
      return NextResponse.json(
        { error: "Orders can only be cancelled before they are shipped." },
        { status: 400 }
      );
    }

    if (existing.payment_mode === "onchain" && session.role !== "admin" && body.escrowStatus !== "CANCELLED") {
      if (!submittedTxHash) {
        return NextResponse.json(
          { error: "On-chain order updates require a confirmed Polygon Amoy transaction hash." },
          { status: 400 }
        );
      }
      const dupTx = db
        .prepare("SELECT id FROM escrow_transactions WHERE LOWER(tx_hash) = LOWER(?)")
        .get(submittedTxHash) as { id: string } | undefined;
      if (dupTx) {
        return NextResponse.json(
          { error: "Duplicate transaction: this txHash has already been recorded." },
          { status: 409 }
        );
      }

      const eventMap: Record<"SHIPPED" | "DELIVERED" | "REFUNDED" | "DISPUTED", "OrderShipped" | "DeliveryConfirmed" | "Refunded" | "DisputeRaised"> = {
        SHIPPED: "OrderShipped",
        DELIVERED: "DeliveryConfirmed",
        REFUNDED: "Refunded",
        DISPUTED: "DisputeRaised",
      };
      const verification = await verifyOnChainEscrowTx({
        txHash: submittedTxHash,
        expectedEvent: eventMap[body.escrowStatus as "SHIPPED" | "DELIVERED" | "REFUNDED" | "DISPUTED"],
      });
      if (!verification.verified) {
        return NextResponse.json(
          { error: verification.reason || "On-chain transaction verification failed" },
          { status: 400 }
        );
      }
    }

    const txHash = submittedTxHash || `0x${crypto.randomBytes(32).toString("hex")}`;

    const trackingId = body.trackingId?.trim() || null;
    const shippingCarrier = body.shippingCarrier?.trim() || null;

    const allowedFromMap: Record<string, string[]> = {
      SHIPPED: ["FUNDED"],
      DELIVERED: ["FUNDED", "SHIPPED"],
      CANCELLED: ["FUNDED"],
      DISPUTED: ["FUNDED", "SHIPPED"],
      REFUNDED: ["FUNDED", "SHIPPED", "DISPUTED", "CANCELLED"],
    };
    const allowedFrom = allowedFromMap[body.escrowStatus] || [];

    const updateTx = db.transaction(() => {
      const placeholders = allowedFrom.map(() => "?").join(", ");
      const upd = db
        .prepare(
          `UPDATE orders
           SET escrow_status = ?, tx_hash = ?, tracking_id = COALESCE(?, tracking_id), shipping_carrier = COALESCE(?, shipping_carrier), updated_at = ?
           WHERE id = ? AND escrow_status IN (${placeholders})`
        )
        .run(
          body.escrowStatus,
          txHash,
          trackingId,
          shippingCarrier,
          now,
          existing.id,
          ...allowedFrom
        );

      if (upd.changes === 0) {
        return false;
      }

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

      return true;
    });

    if (!updateTx()) {
      return NextResponse.json(
        { error: `Invalid order state transition from ${existing.escrow_status} to ${body.escrowStatus}` },
        { status: 409 }
      );
    }

    return NextResponse.json({ ok: true, id: existing.id, escrowStatus: body.escrowStatus, txHash });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update order" },
      { status: 500 }
    );
  }
}

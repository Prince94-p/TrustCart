import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { sanitizeSafeUrl } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const db = getDb();
    const disputes =
      session.role === "admin"
        ? db
            .prepare(
              `SELECT d.*, o.product_id, o.amount_pol, o.escrow_status, p.title as product_title, u.display_name as buyer_name
               FROM disputes d
               JOIN orders o ON o.id = d.order_id
               JOIN products p ON p.id = o.product_id
               JOIN users u ON u.id = d.buyer_id
               ORDER BY d.created_at DESC`
            )
            .all()
        : db
            .prepare(
              `SELECT d.*, o.product_id, o.amount_pol, o.escrow_status, p.title as product_title
               FROM disputes d
               JOIN orders o ON o.id = d.order_id
               JOIN products p ON p.id = o.product_id
               WHERE d.buyer_id = ?
               ORDER BY d.created_at DESC`
            )
            .all(session.id);

    return NextResponse.json({ disputes });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load disputes" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = (await req.json()) as {
      orderId?: string;
      reason?: string;
      description?: string;
      evidenceUrl?: string;
      evidenceName?: string;
    };

    const orderId = body.orderId?.trim();
    const reason = body.reason?.trim();
    const description = body.description?.trim();
    if (!orderId || !reason || !description) {
      return NextResponse.json(
        { error: "orderId, reason, and description are required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const order = db
      .prepare("SELECT id, buyer_wallet, escrow_status FROM orders WHERE id = ?")
      .get(orderId) as { id: string; buyer_wallet: string; escrow_status: string } | undefined;

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    if (
      session.role !== "admin" &&
      order.buyer_wallet.toLowerCase() !== session.walletAddress.toLowerCase()
    ) {
      return NextResponse.json({ error: "You can only dispute your own orders" }, { status: 403 });
    }

    const now = new Date().toISOString();
    const disputeId = `disp-${crypto.randomUUID().slice(0, 8)}`;

    db.transaction(() => {
      db.prepare(
        "INSERT INTO disputes (id, order_id, buyer_id, reason, description, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'OPEN', ?, ?)"
      ).run(disputeId, orderId, session.id, reason, description, now, now);

      const safeEvidenceUrl = sanitizeSafeUrl(body.evidenceUrl);
      if (safeEvidenceUrl) {
        db.prepare(
          "INSERT INTO dispute_evidence (id, dispute_id, file_name, evidence_url, created_at) VALUES (?, ?, ?, ?, ?)"
        ).run(
          `de-${crypto.randomUUID().slice(0, 8)}`,
          disputeId,
          body.evidenceName?.trim() || "Evidence",
          safeEvidenceUrl,
          now
        );
      }

      db.prepare("UPDATE orders SET escrow_status = 'DISPUTED', updated_at = ? WHERE id = ?").run(
        now,
        orderId
      );
    })();

    return NextResponse.json({ id: disputeId, status: "OPEN" }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create dispute" },
      { status: 500 }
    );
  }
}

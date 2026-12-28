import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const db = getDb();
    const dispute = db
      .prepare(
        `SELECT d.*, o.product_id, o.amount_pol, o.escrow_status, o.buyer_wallet, p.title as product_title
         FROM disputes d
         JOIN orders o ON o.id = d.order_id
         JOIN products p ON p.id = o.product_id
         WHERE d.id = ?`
      )
      .get(params.id) as
      | {
          id: string;
          buyer_id: string;
          buyer_wallet: string;
          [key: string]: unknown;
        }
      | undefined;

    if (!dispute) {
      return NextResponse.json({ error: "Dispute not found" }, { status: 404 });
    }

    if (session.role !== "admin" && dispute.buyer_id !== session.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const evidence = db
      .prepare("SELECT id, file_name, evidence_url, created_at FROM dispute_evidence WHERE dispute_id = ?")
      .all(params.id);

    return NextResponse.json({ dispute, evidence });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load dispute" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session || session.role !== "admin") {
      return NextResponse.json({ error: "Admin authorization required" }, { status: 403 });
    }

    const body = (await req.json()) as {
      status?: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "REJECTED";
      resolutionNote?: string;
      refundOrder?: boolean;
    };

    const allowed = new Set(["OPEN", "UNDER_REVIEW", "RESOLVED", "REJECTED"]);
    if (!body.status || !allowed.has(body.status)) {
      return NextResponse.json({ error: "Valid dispute status is required" }, { status: 400 });
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT id, order_id FROM disputes WHERE id = ?")
      .get(params.id) as { id: string; order_id: string } | undefined;
    if (!existing) {
      return NextResponse.json({ error: "Dispute not found" }, { status: 404 });
    }

    const now = new Date().toISOString();
    db.transaction(() => {
      db.prepare(
        "UPDATE disputes SET status = ?, resolution_note = ?, updated_at = ? WHERE id = ?"
      ).run(body.status, body.resolutionNote?.trim() || null, now, params.id);

      if (body.status === "RESOLVED" && body.refundOrder) {
        db.prepare("UPDATE orders SET escrow_status = 'REFUNDED', updated_at = ? WHERE id = ?").run(
          now,
          existing.order_id
        );
      }
    })();

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update dispute" },
      { status: 500 }
    );
  }
}

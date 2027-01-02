import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ addresses: [] });
    }

    const db = getDb();
    const addresses = db
      .prepare(
        "SELECT id, label, full_name, phone, line1, city, state, pincode, country, is_default, created_at FROM addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC"
      )
      .all(session.id);

    return NextResponse.json({ addresses });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load addresses" },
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
      label?: string;
      fullName?: string;
      phone?: string;
      line1?: string;
      city?: string;
      state?: string;
      pincode?: string;
      country?: string;
      isDefault?: boolean;
    };

    const fullName = body.fullName?.trim();
    const phone = body.phone?.trim();
    const line1 = body.line1?.trim();
    const city = body.city?.trim();
    const state = body.state?.trim();
    const pincode = body.pincode?.trim();

    if (!fullName || !phone || !line1 || !city || !state || !pincode) {
      return NextResponse.json({ error: "All address fields are required" }, { status: 400 });
    }

    const db = getDb();
    const id = `addr-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();

    db.transaction(() => {
      if (body.isDefault) {
        db.prepare("UPDATE addresses SET is_default = 0 WHERE user_id = ?").run(session.id);
      }
      db.prepare(
        `INSERT INTO addresses (id, user_id, label, full_name, phone, line1, city, state, pincode, country, is_default, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        session.id,
        body.label?.trim() || "Home",
        fullName,
        phone,
        line1,
        city,
        state,
        pincode,
        body.country?.trim() || "India",
        body.isDefault ? 1 : 0,
        now
      );
    })();

    return NextResponse.json({ id, ok: true }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save address" },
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

    const id = req.nextUrl.searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "Address id is required" }, { status: 400 });
    }

    const db = getDb();
    db.prepare("DELETE FROM addresses WHERE id = ? AND user_id = ?").run(id, session.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete address" },
      { status: 500 }
    );
  }
}

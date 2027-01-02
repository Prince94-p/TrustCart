import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getDb } from "@/lib/db";
import { getSessionUser, setSessionCookie } from "@/lib/auth";
import { toDidPkh } from "@/lib/vc";

export async function GET() {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const db = getDb();
    const userRow = db
      .prepare("SELECT id, wallet_address, did, role, display_name, email, phone, bio, is_demo, created_at FROM users WHERE id = ?")
      .get(session.id) as Record<string, unknown> | undefined;

    const wallets = db
      .prepare("SELECT id, wallet_address, chain_id, last_siwe_at FROM wallet_accounts WHERE user_id = ?")
      .all(session.id);

    const sellerProfile =
      session.role === "seller"
        ? db.prepare("SELECT * FROM seller_profiles WHERE user_id = ?").get(session.id)
        : null;

    return NextResponse.json({
      user: userRow || session,
      wallets,
      sellerProfile,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load profile" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = (await req.json()) as {
      displayName?: string;
      email?: string;
      phone?: string;
      bio?: string;
      shopName?: string;
      location?: string;
      description?: string;
      addWalletAddress?: string;
      removeWalletId?: string;
    };

    const db = getDb();
    const now = new Date().toISOString();

    if (body.email !== undefined && body.email.trim()) {
      const normalizedEmail = body.email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return NextResponse.json({ error: "Invalid email format" }, { status: 400 });
      }
      const existingEmail = db
        .prepare("SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?")
        .get(normalizedEmail, session.id) as { id: string } | undefined;
      if (existingEmail) {
        return NextResponse.json({ error: "Email is already in use by another account" }, { status: 409 });
      }
    }

    if (body.displayName?.trim() || body.email !== undefined || body.phone !== undefined || body.bio !== undefined) {
      db.prepare(
        `UPDATE users
         SET display_name = COALESCE(?, display_name),
             email = COALESCE(?, email),
             phone = COALESCE(?, phone),
             bio = COALESCE(?, bio)
         WHERE id = ?`
      ).run(
        body.displayName?.trim() || null,
        body.email !== undefined ? body.email.trim() : null,
        body.phone !== undefined ? body.phone.trim() : null,
        body.bio !== undefined ? body.bio.trim() : null,
        session.id
      );
      if (body.displayName?.trim()) {
        setSessionCookie({ ...session, displayName: body.displayName.trim() });
      }
    }

    if (session.role === "seller" && (body.shopName || body.location || body.description)) {
      db.prepare(
        `UPDATE seller_profiles
         SET shop_name = COALESCE(?, shop_name),
             location = COALESCE(?, location),
             description = COALESCE(?, description)
         WHERE user_id = ?`
      ).run(
        body.shopName?.trim() ?? null,
        body.location?.trim() ?? null,
        body.description?.trim() ?? null,
        session.id
      );
    }

    if (body.addWalletAddress?.trim()) {
      const addr = body.addWalletAddress.trim();
      if (!/^0x[a-fA-F0-9]{40}$/.test(addr)) {
        return NextResponse.json({ error: "Invalid EVM wallet address (must be 0x + 40 hex chars)" }, { status: 400 });
      }
      db.prepare(
        "INSERT OR IGNORE INTO wallet_accounts (id, user_id, wallet_address, chain_id, last_siwe_at) VALUES (?, ?, ?, 80002, ?)"
      ).run(`wa-${crypto.randomUUID().slice(0, 8)}`, session.id, addr, now);

      // Also update primary active wallet on session
      const newDid = toDidPkh(addr, 80002);
      db.prepare("UPDATE users SET wallet_address = ?, did = ? WHERE id = ?").run(addr, newDid, session.id);
      setSessionCookie({ ...session, walletAddress: addr, did: newDid });
    }

    if (body.removeWalletId?.trim()) {
      db.prepare("DELETE FROM wallet_accounts WHERE id = ? AND user_id = ?").run(
        body.removeWalletId.trim(),
        session.id
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update profile" },
      { status: 500 }
    );
  }
}

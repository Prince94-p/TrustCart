import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getDb } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import { toDidPkh } from "@/lib/vc";
import { SessionUser, UserRole } from "@/lib/types";

function hashPassword(password: string): string {
  const salt = process.env.SESSION_SECRET || "trustcart-salt";
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = (await req.json()) as {
      mode?: "login" | "register";
      email?: string;
      password?: string;
      fullName?: string;
      role?: "buyer" | "seller";
      shopName?: string;
      shopLocation?: string;
    };

    const email = body.email?.trim().toLowerCase();
    const password = body.password || "";

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
    }

    const adminEmail = (
      process.env.ADMIN_EMAIL ||
      (process.env.NODE_ENV === "production" ? "" : "admin@trustcart.demo")
    ).toLowerCase();
    const adminPassword =
      process.env.ADMIN_PASSWORD ||
      (process.env.NODE_ENV === "production" ? "" : "Admin@1234");

    // Unified Admin login through the same email + password form
    if (body.mode !== "register" && adminEmail && adminPassword && email === adminEmail) {
      if (password !== adminPassword) {
        return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
      }
      const adminWallet = "0x71C7656EC7ab88b098defB751B7401B5f6d8976F";
      const adminUser: SessionUser = {
        id: "user-admin-1",
        walletAddress: adminWallet,
        did: toDidPkh(adminWallet, 80002),
        role: "admin",
        displayName: "TrustCart Admin",
        isDemo: true,
      };
      setSessionCookie(adminUser);
      return NextResponse.json({ user: adminUser });
    }

    const db = getDb();
    const pwHash = hashPassword(password);

    if (body.mode === "register") {
      const existing = db
        .prepare("SELECT id FROM users WHERE LOWER(email) = LOWER(?)")
        .get(email) as { id: string } | undefined;
      if (existing) {
        return NextResponse.json({ error: "An account with this email already exists. Please sign in." }, { status: 409 });
      }

      const role: UserRole = body.role === "seller" ? "seller" : "buyer";
      const userId = `user-${crypto.randomUUID().slice(0, 8)}`;
      const wallet = `0x${crypto.randomBytes(20).toString("hex")}`;
      const did = toDidPkh(wallet, 80002);
      const displayName = body.fullName?.trim() || email.split("@")[0];
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO users (id, wallet_address, did, role, display_name, email, password_hash, is_demo, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
      ).run(userId, wallet, did, role, displayName, email, pwHash, now);

      db.prepare(
        "INSERT INTO wallet_accounts (id, user_id, wallet_address, chain_id, last_siwe_at) VALUES (?, ?, ?, 80002, ?)"
      ).run(`wa-${userId}`, userId, wallet, now);

      if (role === "seller") {
        db.prepare(
          "INSERT INTO seller_profiles (id, user_id, shop_name, location, description, verified, rating, created_at) VALUES (?, ?, ?, ?, ?, 0, 4.5, ?)"
        ).run(
          `seller-${userId}`,
          userId,
          body.shopName?.trim() || displayName,
          body.shopLocation?.trim() || "India",
          "Independent TrustCart seller.",
          now
        );
      } else {
        db.prepare("INSERT INTO buyer_profiles (id, user_id, total_orders, created_at) VALUES (?, ?, 0, ?)").run(
          `bp-${userId}`,
          userId,
          now
        );
      }

      const user: SessionUser = {
        id: userId,
        walletAddress: wallet,
        did,
        role,
        displayName,
        isDemo: true,
      };
      setSessionCookie(user);
      return NextResponse.json({ user }, { status: 201 });
    }

    // Standard email + password login
    const row = db
      .prepare(
        "SELECT id, wallet_address, did, role, display_name, password_hash, is_demo FROM users WHERE LOWER(email) = LOWER(?)"
      )
      .get(email) as
      | {
          id: string;
          wallet_address: string;
          did: string;
          role: UserRole;
          display_name: string;
          password_hash: string | null;
          is_demo: number;
        }
      | undefined;

    if (!row || row.password_hash !== pwHash) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const user: SessionUser = {
      id: row.id,
      walletAddress: row.wallet_address,
      did: row.did,
      role: row.role,
      displayName: row.display_name,
      isDemo: Boolean(row.is_demo),
    };
    setSessionCookie(user);
    return NextResponse.json({ user });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Authentication failed" },
      { status: 500 }
    );
  }
}

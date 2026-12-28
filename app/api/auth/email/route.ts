import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getDb } from "@/lib/db";
import { setSessionCookie, upsertWalletUser } from "@/lib/auth";
import { toDidPkh } from "@/lib/vc";
import { hashPassword, verifyPassword } from "@/lib/password";
import { checkRateLimit } from "@/lib/rateLimit";
import { SessionUser, UserRole } from "@/lib/types";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  try {
    const rl = checkRateLimit(req, "auth-email", 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Please try again in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    await ensureSeeded();
    const body = (await req.json()) as {
      mode?: "login" | "register";
      email?: string;
      password?: string;
      fullName?: string;
      role?: "buyer" | "seller";
      mobile?: string;
      country?: string;
      state?: string;
      city?: string;
      pincode?: string;
      address?: string;
      termsAccepted?: boolean;
      ownerName?: string;
      businessName?: string;
      shopName?: string;
      shopLocation?: string;
      businessCategory?: string;
      businessDescription?: string;
      businessAddress?: string;
      gstin?: string;
      registrationDoc?: string;
      logoUrl?: string;
      walletAddress?: string;
    };

    const email = body.email?.trim().toLowerCase();
    const password = body.password || "";

    if (!email || !EMAIL_REGEX.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
    }
    if (!password) {
      return NextResponse.json({ error: "Password is required" }, { status: 400 });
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

    // Demo Buyer & Demo Seller email/password logins (for non-production or demo testing)
    if (body.mode !== "register") {
      if (email === "buyer@trustcart.demo" && password === "Buyer@1234") {
        const buyerUser = await upsertWalletUser({
          walletAddress: "0xBuyer1234567890ABCDEF1234567890ABCDEF1234",
          role: "buyer",
          displayName: "Ananya Sharma (Demo Buyer)",
          isDemo: true,
        });
        setSessionCookie(buyerUser);
        return NextResponse.json({ user: buyerUser });
      }
      if (email === "seller@trustcart.demo" && password === "Seller@1234") {
        const sellerUser = await upsertWalletUser({
          walletAddress: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F",
          role: "seller",
          displayName: "Dharti Farms (Demo Seller)",
          isDemo: true,
        });
        setSessionCookie(sellerUser);
        return NextResponse.json({ user: sellerUser });
      }
    }

    const db = getDb();

    if (body.mode === "register") {
      if (password.length < 8) {
        return NextResponse.json(
          { error: "Password must be at least 8 characters long" },
          { status: 400 }
        );
      }

      const existing = db
        .prepare("SELECT id FROM users WHERE LOWER(email) = LOWER(?)")
        .get(email) as { id: string } | undefined;
      if (existing) {
        return NextResponse.json(
          { error: "An account with this email already exists. Please sign in." },
          { status: 409 }
        );
      }

      const role: UserRole = body.role === "seller" ? "seller" : "buyer";
      const userId = `user-${crypto.randomUUID().slice(0, 8)}`;
      const providedWallet = body.walletAddress?.trim();
      const wallet =
        providedWallet && /^0x[a-fA-F0-9]{40}$/.test(providedWallet)
          ? providedWallet
          : `0x${crypto.randomBytes(20).toString("hex")}`;
      const did = toDidPkh(wallet, 80002);
      const displayName =
        role === "seller"
          ? body.businessName?.trim() || body.shopName?.trim() || body.ownerName?.trim() || email.split("@")[0]
          : body.fullName?.trim() || email.split("@")[0];
      const now = new Date().toISOString();
      const pwHash = hashPassword(password);

      db.prepare(
        `INSERT INTO users (id, wallet_address, did, role, display_name, email, password_hash, phone, country, state, city, pincode, address, email_verified, is_demo, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`
      ).run(
        userId,
        wallet,
        did,
        role,
        displayName,
        email,
        pwHash,
        body.mobile?.trim() || null,
        body.country?.trim() || "India",
        body.state?.trim() || null,
        body.city?.trim() || null,
        body.pincode?.trim() || null,
        body.address?.trim() || body.businessAddress?.trim() || null,
        now
      );

      db.prepare(
        "INSERT INTO wallet_accounts (id, user_id, wallet_address, chain_id, last_siwe_at) VALUES (?, ?, ?, 80002, ?)"
      ).run(`wa-${userId}`, userId, wallet, now);

      if (role === "seller") {
        const resolvedShopName = body.businessName?.trim() || body.shopName?.trim() || displayName;
        const resolvedLocation =
          [body.city?.trim(), body.state?.trim(), body.country?.trim()].filter(Boolean).join(", ") ||
          body.shopLocation?.trim() ||
          "India";

        db.prepare(
          `INSERT INTO seller_profiles (
             id, user_id, shop_name, location, description, verified, rating, created_at,
             owner_name, business_category, business_address, country, state, city, pincode, gstin, registration_doc, logo_url
           ) VALUES (?, ?, ?, ?, ?, 0, 4.5, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          `seller-${userId}`,
          userId,
          resolvedShopName,
          resolvedLocation,
          body.businessDescription?.trim() || "Independent TrustCart seller.",
          now,
          body.ownerName?.trim() || displayName,
          body.businessCategory?.trim() || "Other Products",
          body.businessAddress?.trim() || null,
          body.country?.trim() || "India",
          body.state?.trim() || null,
          body.city?.trim() || null,
          body.pincode?.trim() || null,
          body.gstin?.trim() || null,
          body.registrationDoc?.trim() || null,
          body.logoUrl?.trim() || null
        );
      } else {
        db.prepare("INSERT INTO buyer_profiles (id, user_id, total_orders, created_at) VALUES (?, ?, 0, ?)").run(
          `bp-${userId}`,
          userId,
          now
        );
      }

      // Create email verification token
      const rawVerifyToken = crypto.randomBytes(24).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(rawVerifyToken).digest("hex");
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      db.prepare(
        "INSERT INTO email_verification_tokens (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)"
      ).run(`evt-${crypto.randomUUID().slice(0, 8)}`, userId, tokenHash, expiresAt, now);

      const user: SessionUser = {
        id: userId,
        walletAddress: wallet,
        did,
        role,
        displayName,
        isDemo: false,
      };
      setSessionCookie(user);
      return NextResponse.json(
        {
          user,
          verificationPath: `/verify-email?token=${rawVerifyToken}`,
        },
        { status: 201 }
      );
    }

    // Standard email + password login
    const row = db
      .prepare(
        "SELECT id, wallet_address, did, role, display_name, password_hash, is_demo, suspended FROM users WHERE LOWER(email) = LOWER(?)"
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
          suspended?: number;
        }
      | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }
    if (row.suspended) {
      return NextResponse.json(
        { error: "This account has been suspended. Please contact support." },
        { status: 403 }
      );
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

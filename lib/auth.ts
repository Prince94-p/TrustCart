import crypto from "crypto";
import { cookies } from "next/headers";
import { SessionUser, UserRole } from "./types";
import { getDb, ensureSeeded } from "./db";
import { toDidPkh } from "./vc";

const COOKIE_NAME = "trustcart_session";
const SECRET = process.env.SESSION_SECRET || "trustcart-dev-session-secret-change-in-prod";
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days

interface SignedSessionPayload extends SessionUser {
  exp?: number;
}

function signToken(payload: SessionUser): string {
  const withExp: SignedSessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
  };
  const data = Buffer.from(JSON.stringify(withExp), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto.createHmac("sha256", SECRET).update(data).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as SignedSessionPayload;
    if (typeof parsed.exp === "number" && parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getSessionUser(): SessionUser | null {
  const cookieStore = cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function setSessionCookie(user: SessionUser) {
  const token = signToken(user);
  cookies().set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: process.env.NODE_ENV === "production",
  });
}

export function clearSessionCookie() {
  cookies().delete(COOKIE_NAME);
}

export function isAdminWallet(walletAddress: string): boolean {
  const list = (process.env.ADMIN_WALLETS || "0x71C7656EC7ab88b098defB751B7401B5f6d8976F")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(walletAddress.toLowerCase());
}

export async function upsertWalletUser(params: {
  walletAddress: string;
  role: UserRole;
  displayName?: string;
  isDemo: boolean;
}): Promise<SessionUser> {
  await ensureSeeded();
  const db = getDb();
  const existing = db
    .prepare("SELECT id, wallet_address, did, role, display_name, is_demo FROM users WHERE LOWER(wallet_address) = LOWER(?)")
    .get(params.walletAddress) as
    | { id: string; wallet_address: string; did: string; role: UserRole; display_name: string; is_demo: number }
    | undefined;

  const did = toDidPkh(params.walletAddress, 80002);
  const now = new Date().toISOString();

  if (existing) {
    const resolvedRole: UserRole =
      params.role === "admin" && isAdminWallet(params.walletAddress)
        ? "admin"
        : params.role || existing.role;
    db.prepare("UPDATE users SET role = ?, is_demo = ? WHERE id = ?").run(
      resolvedRole,
      params.isDemo ? 1 : 0,
      existing.id
    );
    db.prepare("UPDATE wallet_accounts SET last_siwe_at = ? WHERE user_id = ?").run(now, existing.id);
    return {
      id: existing.id,
      walletAddress: existing.wallet_address,
      did: existing.did,
      role: resolvedRole,
      displayName: existing.display_name,
      isDemo: params.isDemo,
    };
  }

  const userId = `user-${crypto.randomUUID().slice(0, 8)}`;
  const resolvedRole: UserRole =
    params.role === "admin" && !isAdminWallet(params.walletAddress) ? "buyer" : params.role;
  const displayName =
    params.displayName || `${params.walletAddress.slice(0, 6)}...${params.walletAddress.slice(-4)}`;

  db.prepare(
    "INSERT INTO users (id, wallet_address, did, role, display_name, is_demo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(userId, params.walletAddress, did, resolvedRole, displayName, params.isDemo ? 1 : 0, now);

  db.prepare(
    "INSERT INTO wallet_accounts (id, user_id, wallet_address, chain_id, last_siwe_at) VALUES (?, ?, ?, 80002, ?)"
  ).run(`wa-${userId}`, userId, params.walletAddress, now);

  if (resolvedRole === "seller") {
    db.prepare(
      "INSERT INTO seller_profiles (id, user_id, shop_name, location, description, verified, rating, created_at) VALUES (?, ?, ?, ?, ?, 0, 4.5, ?)"
    ).run(`seller-${userId}`, userId, displayName, "India", "Independent TrustCart seller.", now);
  } else {
    db.prepare("INSERT INTO buyer_profiles (id, user_id, total_orders, created_at) VALUES (?, ?, 0, ?)").run(
      `bp-${userId}`,
      userId,
      now
    );
  }

  return {
    id: userId,
    walletAddress: params.walletAddress,
    did,
    role: resolvedRole,
    displayName,
    isDemo: params.isDemo,
  };
}

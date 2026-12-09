import { NextRequest, NextResponse } from "next/server";
import { setSessionCookie, upsertWalletUser } from "@/lib/auth";
import { UserRole } from "@/lib/types";

const DEMO_WALLETS: Record<UserRole, { wallet: string; name: string }> = {
  buyer: {
    wallet: "0xBuyer1234567890ABCDEF1234567890ABCDEF1234",
    name: "Ananya Sharma (Demo Buyer)",
  },
  seller: {
    wallet: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F",
    name: "Dharti Farms (Demo Seller)",
  },
  admin: {
    wallet: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F",
    name: "TrustCart Admin (Demo)",
  },
};

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { role?: UserRole; adminKey?: string };
    const role: UserRole = body.role === "seller" || body.role === "admin" ? body.role : "buyer";

    if (role === "admin") {
      const expected =
        process.env.ADMIN_DEMO_SECRET ||
        (process.env.NODE_ENV === "production" ? "" : "trustcart-admin-demo");
      if (!expected || body.adminKey !== expected) {
        return NextResponse.json(
          { error: "Invalid admin authorization key" },
          { status: 403 }
        );
      }
    }

    const demo = DEMO_WALLETS[role];
    const user = await upsertWalletUser({
      walletAddress: demo.wallet,
      role,
      displayName: demo.name,
      isDemo: true,
    });

    setSessionCookie(user);
    return NextResponse.json({ user });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Demo login failed" },
      { status: 500 }
    );
  }
}

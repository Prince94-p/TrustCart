import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getAllOrders, getDb, getProductById } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  try {
    const session = getSessionUser();
    const orders = await getAllOrders(session?.id ?? null);
    return NextResponse.json({ orders });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load orders" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json(
        { error: "Authentication required. Please log in before purchasing." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      productId?: string;
      paymentMode?: "onchain" | "simulated";
      txHash?: string;
      buyerWallet?: string;
    };

    if (!body.productId?.trim()) {
      return NextResponse.json({ error: "productId is required" }, { status: 400 });
    }

    const product = await getProductById(body.productId.trim());
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    if (product.trustStatus === "revoked") {
      return NextResponse.json(
        { error: "Escrow blocked: this product has a revoked credential." },
        { status: 400 }
      );
    }
    if (product.pricePol > 0.05) {
      return NextResponse.json(
        { error: "Order exceeds the 0.05 POL per-order testnet safety limit." },
        { status: 400 }
      );
    }

    const paymentMode = body.paymentMode === "onchain" ? "onchain" : "simulated";
    if (paymentMode === "onchain" && !body.txHash) {
      return NextResponse.json(
        { error: "On-chain escrow requires a confirmed transaction hash from your wallet." },
        { status: 400 }
      );
    }

    const buyerWallet =
      body.buyerWallet?.trim() ||
      session?.walletAddress ||
      "0xBuyer1234567890ABCDEF1234567890ABCDEF1234";

    const orderId = `order-${1000 + Math.floor(Math.random() * 9000)}`;
    const txHash =
      body.txHash?.trim() ||
      `0x${crypto.randomBytes(32).toString("hex")}`;
    const now = new Date().toISOString();

    const db = getDb();
    const ephemeralUserId = session.isDemo ? session.id : null;
    db.prepare(
      `INSERT INTO orders (id, product_id, buyer_wallet, seller_wallet, amount_pol, payment_mode, escrow_status, tx_hash, ephemeral_user_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'FUNDED', ?, ?, ?, ?)`
    ).run(orderId, product.id, buyerWallet, product.sellerWallet, product.pricePol, paymentMode, txHash, ephemeralUserId, now, now);

    db.prepare(
      `INSERT INTO escrow_transactions (id, order_id, action, actor_wallet, amount_pol, payment_mode, tx_hash, created_at)
       VALUES (?, ?, 'ESCROW_FUNDED', ?, ?, ?, ?, ?)`
    ).run(`etx-${crypto.randomUUID().slice(0, 8)}`, orderId, buyerWallet, product.pricePol, paymentMode, txHash, now);

    db.prepare(
      `INSERT INTO transaction_history (id, wallet_address, kind, reference_id, amount_pol, tx_hash, mode, created_at)
       VALUES (?, ?, 'ORDER_ESCROW', ?, ?, ?, ?, ?)`
    ).run(`th-${crypto.randomUUID().slice(0, 8)}`, buyerWallet, orderId, product.pricePol, txHash, paymentMode, now);

    return NextResponse.json({ id: orderId, txHash, paymentMode }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create order" },
      { status: 500 }
    );
  }
}

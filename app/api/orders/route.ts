import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded, getAllOrders, getDb, getProductById } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { toDidPkh } from "@/lib/vc";
import { verifyOnChainEscrowTx } from "@/lib/onchainVerify";

export async function GET() {
  try {
    const session = getSessionUser();
    if (!session) {
      return NextResponse.json({ orders: [], error: "Authentication required" }, { status: 401 });
    }

    const allOrders = await getAllOrders(session.id);
    if (session.role === "admin") {
      return NextResponse.json({ orders: allOrders });
    }

    const db = getDb();
    const linkedWallets = db
      .prepare("SELECT wallet_address FROM wallet_accounts WHERE user_id = ?")
      .all(session.id) as { wallet_address: string }[];
    const walletSet = new Set([
      session.walletAddress.toLowerCase(),
      ...linkedWallets.map((w) => w.wallet_address.toLowerCase()),
    ]);

    const orders = allOrders.filter(
      (o) =>
        walletSet.has(o.buyerWallet.toLowerCase()) ||
        walletSet.has(o.sellerWallet.toLowerCase())
    );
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
      onChainOrderId?: string;
      buyerWallet?: string;
    };

    if (!body.productId?.trim()) {
      return NextResponse.json({ error: "productId is required" }, { status: 400 });
    }

    const product = await getProductById(body.productId.trim());
    if (!product) {
      return NextResponse.json({ error: "Referenced product_id does not exist" }, { status: 400 });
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

    const db = getDb();
    const submittedTxHash = body.txHash?.trim();

    if (paymentMode === "onchain" && submittedTxHash) {
      const dupOrder = db
        .prepare("SELECT id FROM orders WHERE LOWER(tx_hash) = LOWER(?)")
        .get(submittedTxHash) as { id: string } | undefined;
      const dupEtx = db
        .prepare("SELECT id FROM escrow_transactions WHERE LOWER(tx_hash) = LOWER(?)")
        .get(submittedTxHash) as { id: string } | undefined;

      if (dupOrder || dupEtx) {
        return NextResponse.json(
          { error: "Duplicate transaction: this txHash has already been processed." },
          { status: 409 }
        );
      }

      const verification = await verifyOnChainEscrowTx({
        txHash: submittedTxHash,
        expectedEvent: "EscrowCreated",
      });
      if (!verification.verified) {
        return NextResponse.json(
          { error: verification.reason || "On-chain escrow verification failed" },
          { status: 400 }
        );
      }
    }

    const buyerWallet =
      body.buyerWallet?.trim() ||
      session.walletAddress ||
      "0xBuyer1234567890ABCDEF1234567890ABCDEF1234";

    if (
      session.role !== "admin" &&
      product.sellerWallet.toLowerCase() === buyerWallet.toLowerCase()
    ) {
      return NextResponse.json(
        { error: "Sellers cannot purchase their own listings" },
        { status: 403 }
      );
    }

    const orderId = `order-${1000 + Math.floor(Math.random() * 9000)}`;
    const onChainOrderId = body.onChainOrderId?.trim() || null;
    const txHash = submittedTxHash || `0x${crypto.randomBytes(32).toString("hex")}`;
    const now = new Date().toISOString();

    const ephemeralUserId = session.isDemo ? session.id : null;

    const createOrderTx = db.transaction(() => {
      // Atomic stock check & decrement inside transaction to prevent negative inventory / race conditions
      const stockUpdate = db
        .prepare("UPDATE products SET stock = stock - 1 WHERE id = ? AND stock >= 1")
        .run(product.id);
      if (stockUpdate.changes === 0) {
        const exists = db.prepare("SELECT id FROM products WHERE id = ?").get(product.id);
        if (!exists) {
          throw new Error(`Referenced product '${product.id}' not found`);
        }
        throw new Error("OUT_OF_STOCK");
      }

      // Ensure buyer wallet exists in users (upsert buyer record if missing)
      const existingBuyer = db
        .prepare("SELECT id FROM users WHERE lower(wallet_address) = lower(?)")
        .get(buyerWallet) as { id: string } | undefined;

      if (!existingBuyer) {
        const buyerUserId = `buyer-${crypto.randomUUID().slice(0, 8)}`;
        db.prepare(
          `INSERT INTO users (id, wallet_address, did, role, display_name, is_demo, created_at)
           VALUES (?, ?, ?, 'buyer', ?, ?, ?)`
        ).run(
          buyerUserId,
          buyerWallet,
          toDidPkh(buyerWallet, 80002),
          session.displayName || "TrustCart Buyer",
          session.isDemo ? 1 : 0,
          now
        );
        db.prepare(
          "INSERT OR IGNORE INTO buyer_profiles (id, user_id, total_orders, created_at) VALUES (?, ?, 0, ?)"
        ).run(`bp-${buyerUserId}`, buyerUserId, now);
      }

      db.prepare(
        `INSERT INTO orders (id, product_id, buyer_wallet, seller_wallet, amount_pol, payment_mode, escrow_status, tx_hash, on_chain_order_id, ephemeral_user_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'FUNDED', ?, ?, ?, ?, ?)`
      ).run(
        orderId,
        product.id,
        buyerWallet,
        product.sellerWallet,
        product.pricePol,
        paymentMode,
        txHash,
        onChainOrderId,
        ephemeralUserId,
        now,
        now
      );

      db.prepare(
        `INSERT INTO escrow_transactions (id, order_id, action, actor_wallet, amount_pol, payment_mode, tx_hash, created_at)
         VALUES (?, ?, 'ESCROW_FUNDED', ?, ?, ?, ?, ?)`
      ).run(`etx-${crypto.randomUUID().slice(0, 8)}`, orderId, buyerWallet, product.pricePol, paymentMode, txHash, now);

      db.prepare(
        `INSERT INTO transaction_history (id, wallet_address, kind, reference_id, amount_pol, tx_hash, mode, created_at)
         VALUES (?, ?, 'ORDER_ESCROW', ?, ?, ?, ?, ?)`
      ).run(`th-${crypto.randomUUID().slice(0, 8)}`, buyerWallet, orderId, product.pricePol, txHash, paymentMode, now);

      db.prepare(
        `INSERT INTO admin_activity (id, actor_wallet, action, target_id, details, created_at)
         VALUES (?, ?, 'ORDER_CREATED', ?, ?, ?)`
      ).run(
        `act-${crypto.randomUUID().slice(0, 8)}`,
        buyerWallet,
        orderId,
        `Order ${orderId} funded (${product.pricePol} POL, ${paymentMode}) for ${product.title}`,
        now
      );
    });

    createOrderTx();

    return NextResponse.json({ id: orderId, txHash, paymentMode }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create order";
    const status = msg.includes("not found") ? 400 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}

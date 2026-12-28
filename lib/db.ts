import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { createIssuerKeyMaterial, signW3CJwtVc, toDidPkh, type IssuerKeyMaterial } from "./vc";
import {
  ClaimVerificationState,
  CredentialRecord,
  OrderRecord,
  ProductCategory,
  ProductClaimRecord,
  ProductRecord,
} from "./types";

const DB_PATH = process.env.DATABASE_PATH
  ? path.resolve(process.cwd(), process.env.DATABASE_PATH)
  : path.resolve(process.cwd(), ".data/trustcart.db");

let dbInstance: Database.Database | null = null;
let seedPromise: Promise<void> | null = null;

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  initSchema(db);
  dbInstance = db;
  return db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS server_keys (
      kid TEXT PRIMARY KEY,
      private_jwk TEXT NOT NULL,
      public_jwk TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      wallet_address TEXT UNIQUE NOT NULL,
      did TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('buyer','seller','admin')),
      display_name TEXT NOT NULL,
      email TEXT,
      password_hash TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wallet_accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      wallet_address TEXT UNIQUE NOT NULL,
      chain_id INTEGER NOT NULL DEFAULT 80002,
      last_siwe_at TEXT
    );

    CREATE TABLE IF NOT EXISTS seller_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      shop_name TEXT NOT NULL,
      location TEXT NOT NULL,
      description TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 0,
      rating REAL NOT NULL DEFAULT 4.5,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS buyer_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      total_orders INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS credential_issuers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      issuer_did TEXT UNIQUE NOT NULL,
      wallet_address TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS credentials (
      id TEXT PRIMARY KEY,
      credential_type TEXT NOT NULL CHECK(credential_type IN ('SellerCredential','ProductCredential')),
      name TEXT NOT NULL,
      issuer_did TEXT NOT NULL,
      issuer_name TEXT NOT NULL,
      holder_did TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      claims_json TEXT NOT NULL,
      issued_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      jwt TEXT NOT NULL,
      vc_json TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1,
      on_chain_tx_hash TEXT
    );

    CREATE TABLE IF NOT EXISTS credential_revocations (
      credential_id TEXT PRIMARY KEY REFERENCES credentials(id) ON DELETE CASCADE,
      revoked_by TEXT NOT NULL,
      reason TEXT NOT NULL,
      revoked_at TEXT NOT NULL,
      tx_hash TEXT
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      seller_id TEXT NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      price_pol REAL NOT NULL,
      inr_price INTEGER NOT NULL,
      stock INTEGER NOT NULL DEFAULT 25,
      rating REAL NOT NULL DEFAULT 4.6,
      review_count INTEGER NOT NULL DEFAULT 12,
      status TEXT NOT NULL DEFAULT 'published' CHECK(status IN ('published','draft')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS product_images (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      image_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS product_claims (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      claim_text TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('verified','unverified','mismatch','expired','revoked')),
      reason TEXT NOT NULL,
      credential_id TEXT REFERENCES credentials(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS verification_reports (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      engine TEXT NOT NULL,
      overall_risk TEXT NOT NULL CHECK(overall_risk IN ('low','medium','high')),
      summary TEXT NOT NULL,
      report_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      buyer_wallet TEXT NOT NULL,
      seller_wallet TEXT NOT NULL,
      amount_pol REAL NOT NULL,
      payment_mode TEXT NOT NULL CHECK(payment_mode IN ('onchain','simulated')),
      escrow_status TEXT NOT NULL CHECK(escrow_status IN ('FUNDED','SHIPPED','DELIVERED','REFUNDED','DISPUTED')),
      tx_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS escrow_transactions (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      actor_wallet TEXT NOT NULL,
      amount_pol REAL NOT NULL,
      payment_mode TEXT NOT NULL,
      tx_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transaction_history (
      id TEXT PRIMARY KEY,
      wallet_address TEXT NOT NULL,
      kind TEXT NOT NULL,
      reference_id TEXT NOT NULL,
      amount_pol REAL NOT NULL DEFAULT 0,
      tx_hash TEXT NOT NULL,
      mode TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_activity (
      id TEXT PRIMARY KEY,
      actor_wallet TEXT NOT NULL,
      action TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS siwe_nonces (
      nonce TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL DEFAULT 1 CHECK(quantity > 0),
      created_at TEXT NOT NULL,
      UNIQUE(user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS wishlists (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS addresses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL DEFAULT 'Default',
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      line1 TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      pincode TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'India',
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS disputes (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      buyer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('OPEN','UNDER_REVIEW','RESOLVED','REJECTED')) DEFAULT 'OPEN',
      resolution_note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS dispute_evidence (
      id TEXT PRIMARY KEY,
      dispute_id TEXT NOT NULL REFERENCES disputes(id) ON DELETE CASCADE,
      file_name TEXT NOT NULL,
      evidence_url TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_verification_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      verified_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
    CREATE INDEX IF NOT EXISTS idx_products_seller ON products(seller_id);
    CREATE INDEX IF NOT EXISTS idx_claims_product ON product_claims(product_id);
    CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders(buyer_wallet);
    CREATE INDEX IF NOT EXISTS idx_orders_seller ON orders(seller_wallet);
    CREATE INDEX IF NOT EXISTS idx_cart_user ON cart_items(user_id);
    CREATE INDEX IF NOT EXISTS idx_wishlist_user ON wishlists(user_id);
    CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
    CREATE INDEX IF NOT EXISTS idx_disputes_order ON disputes(order_id);
  `);

  const ensureColumn = (table: string, column: string, definition: string) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
    if (!cols.some((c) => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  };

  // Safe migrations for users, seller_profiles, products, orders
  ensureColumn("users", "email", "TEXT");
  ensureColumn("users", "password_hash", "TEXT");
  ensureColumn("users", "phone", "TEXT");
  ensureColumn("users", "bio", "TEXT");
  ensureColumn("users", "country", "TEXT");
  ensureColumn("users", "state", "TEXT");
  ensureColumn("users", "city", "TEXT");
  ensureColumn("users", "pincode", "TEXT");
  ensureColumn("users", "address", "TEXT");
  ensureColumn("users", "email_verified", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn("users", "suspended", "INTEGER NOT NULL DEFAULT 0");

  ensureColumn("seller_profiles", "owner_name", "TEXT");
  ensureColumn("seller_profiles", "business_category", "TEXT");
  ensureColumn("seller_profiles", "business_address", "TEXT");
  ensureColumn("seller_profiles", "country", "TEXT");
  ensureColumn("seller_profiles", "state", "TEXT");
  ensureColumn("seller_profiles", "city", "TEXT");
  ensureColumn("seller_profiles", "pincode", "TEXT");
  ensureColumn("seller_profiles", "gstin", "TEXT");
  ensureColumn("seller_profiles", "registration_doc", "TEXT");
  ensureColumn("seller_profiles", "logo_url", "TEXT");

  ensureColumn("products", "ephemeral_user_id", "TEXT");
  ensureColumn("orders", "ephemeral_user_id", "TEXT");
  ensureColumn("orders", "on_chain_order_id", "TEXT");
  ensureColumn("orders", "tracking_id", "TEXT");
  ensureColumn("orders", "shipping_carrier", "TEXT");
  ensureColumn("orders", "shipping_address_json", "TEXT");
}

export async function getOrCreateIssuerKey(): Promise<IssuerKeyMaterial> {
  const db = getDb();
  const row = db.prepare("SELECT kid, private_jwk, public_jwk FROM server_keys LIMIT 1").get() as
    | { kid: string; private_jwk: string; public_jwk: string }
    | undefined;
  if (row) {
    return {
      kid: row.kid,
      privateJwk: JSON.parse(row.private_jwk),
      publicJwk: JSON.parse(row.public_jwk),
    };
  }
  const keyMaterial = await createIssuerKeyMaterial();
  db.prepare("INSERT INTO server_keys (kid, private_jwk, public_jwk, created_at) VALUES (?, ?, ?, ?)").run(
    keyMaterial.kid,
    JSON.stringify(keyMaterial.privateJwk),
    JSON.stringify(keyMaterial.publicJwk),
    new Date().toISOString()
  );
  return keyMaterial;
}

export async function ensureSeeded(): Promise<void> {
  const db = getDb();
  const existing = db.prepare("SELECT COUNT(*) as cnt FROM products").get() as { cnt: number };
  if (existing.cnt > 0) return;

  if (!seedPromise) {
    seedPromise = seedDatabase().finally(() => {
      seedPromise = null;
    });
  }
  await seedPromise;
}

async function seedDatabase() {
  const db = getDb();
  const keyMaterial = await getOrCreateIssuerKey();
  const now = new Date().toISOString();

  const issuerWallet = "0x99F1a2B3c4D5E6F708192a3b4C5D6E7F8091a2b3";
  const issuerDid = toDidPkh(issuerWallet, 80002);

  // Issuers
  db.prepare(
    "INSERT OR IGNORE INTO credential_issuers (id, name, issuer_did, wallet_address, active, created_at) VALUES (?, ?, ?, ?, 1, ?)"
  ).run("issuer-trustcart", "TrustCart Registry Authority (Demo)", issuerDid, issuerWallet, now);
  db.prepare(
    "INSERT OR IGNORE INTO credential_issuers (id, name, issuer_did, wallet_address, active, created_at) VALUES (?, ?, ?, ?, 1, ?)"
  ).run(
    "issuer-handloom",
    "All-India Artisan & Handloom Council (Demo)",
    toDidPkh("0x44a1000000000000000000000000000000001122"),
    "0x44a1000000000000000000000000000000001122",
    now
  );

  // Users + Profiles
  const seller1Wallet = "0x71C7656EC7ab88b098defB751B7401B5f6d8976F";
  const seller2Wallet = "0x92A1b2C3D4e5F60718293A4b5c6D7E8f901211BC";
  const seller3Wallet = "0x44D1e2F3a4b5c6D7E8F90123456789abcdefA08C";
  const seller4Wallet = "0x55e2f3a4b5C6D7e8F90123456789aBcdeF123456"; // unverified seller
  const buyerWallet = "0xBuyer1234567890ABCDEF1234567890ABCDEF1234";

  const users = [
    { id: "user-seller-1", wallet: seller1Wallet, role: "seller", name: "Dharti Farms" },
    { id: "user-seller-2", wallet: seller2Wallet, role: "seller", name: "Meera Handlooms" },
    { id: "user-seller-3", wallet: seller3Wallet, role: "seller", name: "Mitti Studio" },
    { id: "user-seller-4", wallet: seller4Wallet, role: "seller", name: "Kisan Direct" },
    { id: "user-buyer-1", wallet: buyerWallet, role: "buyer", name: "Ananya Sharma (Demo Buyer)" },
  ];

  for (const u of users) {
    db.prepare(
      "INSERT OR IGNORE INTO users (id, wallet_address, did, role, display_name, is_demo, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)"
    ).run(u.id, u.wallet, toDidPkh(u.wallet), u.role, u.name, now);
    db.prepare(
      "INSERT OR IGNORE INTO wallet_accounts (id, user_id, wallet_address, chain_id, last_siwe_at) VALUES (?, ?, ?, 80002, ?)"
    ).run(`wa-${u.id}`, u.id, u.wallet, now);
  }

  db.prepare("INSERT OR IGNORE INTO buyer_profiles (id, user_id, total_orders, created_at) VALUES (?, ?, 2, ?)").run(
    "bp-1",
    "user-buyer-1",
    now
  );

  const sellers = [
    {
      id: "seller-1",
      userId: "user-seller-1",
      shop: "Dharti Farms",
      location: "Salem, Tamil Nadu",
      desc: "Small-batch cold-pressed oils, raw honey, and heirloom spices.",
      verified: 1,
      rating: 4.8,
    },
    {
      id: "seller-2",
      userId: "user-seller-2",
      shop: "Meera Handlooms",
      location: "Kutch, Gujarat",
      desc: "Handwoven cotton sarees and biodegradable jute bags by local artisans.",
      verified: 1,
      rating: 4.9,
    },
    {
      id: "seller-3",
      userId: "user-seller-3",
      shop: "Mitti Studio",
      location: "Jaipur, Rajasthan",
      desc: "Wheel-thrown ceramic vases and traditional terracotta craft.",
      verified: 1,
      rating: 4.6,
    },
    {
      id: "seller-4",
      userId: "user-seller-4",
      shop: "Kisan Direct",
      location: "Pune, Maharashtra",
      desc: "Independent rural collective listing farm goods and accessories.",
      verified: 0,
      rating: 4.1,
    },
  ];

  for (const s of sellers) {
    db.prepare(
      "INSERT OR IGNORE INTO seller_profiles (id, user_id, shop_name, location, description, verified, rating, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(s.id, s.userId, s.shop, s.location, s.desc, s.verified, s.rating, now);
  }

  // Signed W3C Verifiable Credentials
  const credDefs = [
    {
      id: "VC-2026-HONEY-ORG",
      type: "ProductCredential" as const,
      name: "NPOP Organic Certification",
      holder: toDidPkh(seller1Wallet),
      subjectId: "honey-001",
      claims: ["100% Organic"],
      days: 365,
      revoked: false,
      expired: false,
    },
    {
      id: "VC-2026-HONEY-FSSAI",
      type: "ProductCredential" as const,
      name: "FSSAI Food Safety Registration",
      holder: toDidPkh(seller1Wallet),
      subjectId: "honey-001",
      claims: ["FSSAI Registered"],
      days: 365,
      revoked: false,
      expired: false,
    },
    {
      id: "VC-2026-COCONUT-ORG",
      type: "ProductCredential" as const,
      name: "Organic Cold-Pressed Attestation",
      holder: toDidPkh(seller1Wallet),
      subjectId: "coconut-001",
      claims: ["100% Pure", "Natural", "Cold-Pressed"],
      days: 365,
      revoked: false,
      expired: false,
    },
    {
      id: "VC-2026-SAREE-HND",
      type: "ProductCredential" as const,
      name: "Handloom Mark Credential",
      holder: toDidPkh(seller2Wallet),
      subjectId: "saree-002",
      claims: ["Handloom", "100% Cotton"],
      days: 365,
      revoked: false,
      expired: false,
    },
    {
      id: "VC-2026-JUTE-MISMATCH",
      type: "ProductCredential" as const,
      name: "Synthetic Polymer Packaging Cert",
      holder: toDidPkh(seller2Wallet),
      subjectId: "bag-002",
      claims: ["Handwoven"],
      days: 365,
      revoked: false,
      expired: false,
    },
    {
      id: "VC-2026-VASE-REVOKED",
      type: "ProductCredential" as const,
      name: "Artisan Craft Guild Credential",
      holder: toDidPkh(seller3Wallet),
      subjectId: "craft-004",
      claims: ["Handmade"],
      days: 365,
      revoked: true,
      expired: false,
    },
    {
      id: "VC-2026-COFFEE-EXP",
      type: "ProductCredential" as const,
      name: "Origin Roaster Certificate",
      holder: toDidPkh(seller1Wallet),
      subjectId: "coffee-005",
      claims: ["Single-Origin"],
      days: -30,
      revoked: false,
      expired: true,
    },
    {
      id: "VC-2026-SELLER-DHARTI",
      type: "SellerCredential" as const,
      name: "Verified Merchant Identity",
      holder: toDidPkh(seller1Wallet),
      subjectId: seller1Wallet,
      claims: ["Verified Seller", "KYC Completed"],
      days: 365,
      revoked: false,
      expired: false,
    },
    {
      id: "VC-2026-SOLAR-TECH",
      type: "ProductCredential" as const,
      name: "BIS Safety & Efficiency Cert",
      holder: toDidPkh(seller3Wallet),
      subjectId: "solar-007",
      claims: ["BIS Certified", "20W Solar Output"],
      days: 365,
      revoked: false,
      expired: false,
    },
  ];

  for (const c of credDefs) {
    const signed = await signW3CJwtVc({
      id: c.id,
      credentialType: c.type,
      issuerDid,
      issuerName: "TrustCart Registry Authority (Demo)",
      holderDid: c.holder,
      subjectId: c.subjectId,
      claims: c.claims,
      expiresInDays: c.days,
      keyMaterial,
    });
    db.prepare(
      `INSERT OR IGNORE INTO credentials
       (id, credential_type, name, issuer_did, issuer_name, holder_did, subject_id, claims_json, issued_at, expires_at, jwt, vc_json, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    ).run(
      c.id,
      c.type,
      c.name,
      issuerDid,
      "TrustCart Registry Authority (Demo)",
      c.holder,
      c.subjectId,
      JSON.stringify(c.claims),
      signed.issuedAt,
      signed.expiresAt,
      signed.jwt,
      JSON.stringify(signed.vcJson)
    );

    if (c.revoked) {
      db.prepare(
        "INSERT OR IGNORE INTO credential_revocations (credential_id, revoked_by, reason, revoked_at) VALUES (?, ?, ?, ?)"
      ).run(c.id, issuerDid, "Quality audit discrepancy during periodic review", now);
    }
  }

  // Products across all 7 categories
  const productSeeds: {
    id: string;
    sellerId: string;
    title: string;
    desc: string;
    category: ProductCategory;
    pricePol: number;
    inrPrice: number;
    stock: number;
    rating: number;
    reviews: number;
    img: string;
    claims: { text: string; status: ClaimVerificationState; reason: string; credId: string | null }[];
    risk: "low" | "medium" | "high";
    summary: string;
  }[] = [
    {
      id: "honey-001",
      sellerId: "seller-1",
      title: "Organic Handmade Honey",
      desc: "Raw multiflora forest honey harvested by independent beekeepers. Demonstrates verified claims alongside an unsupported 'Locally Produced' claim.",
      category: "Food and Agriculture",
      pricePol: 0.032,
      inrPrice: 540,
      stock: 28,
      rating: 4.7,
      reviews: 19,
      img: "https://images.unsplash.com/photo-1587049352851-8d4e89133924?w=900",
      claims: [
        { text: "100% Organic", status: "verified", reason: "Matching valid credential found (VC-2026-HONEY-ORG).", credId: "VC-2026-HONEY-ORG" },
        { text: "FSSAI Registered", status: "verified", reason: "Matching valid credential found (VC-2026-HONEY-FSSAI).", credId: "VC-2026-HONEY-FSSAI" },
        { text: "Locally Produced", status: "unverified", reason: "No matching origin credential available.", credId: null },
      ],
      risk: "medium",
      summary: "2 of 3 claims verified against signed credentials. 'Locally Produced' is unverified.",
    },
    {
      id: "coconut-001",
      sellerId: "seller-1",
      title: "Cold-Pressed Coconut Oil",
      desc: "100% pure and natural virgin coconut oil pressed from sun-dried Kerala coconuts in small batches.",
      category: "Organic Products",
      pricePol: 0.035,
      inrPrice: 640,
      stock: 45,
      rating: 4.8,
      reviews: 23,
      img: "https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?w=900",
      claims: [
        { text: "100% Pure", status: "verified", reason: "Backed by VC-2026-COCONUT-ORG.", credId: "VC-2026-COCONUT-ORG" },
        { text: "Natural", status: "verified", reason: "Backed by VC-2026-COCONUT-ORG.", credId: "VC-2026-COCONUT-ORG" },
        { text: "Cold-Pressed", status: "verified", reason: "Backed by VC-2026-COCONUT-ORG.", credId: "VC-2026-COCONUT-ORG" },
      ],
      risk: "low",
      summary: "All 3 claims match valid, unrevoked ES256 credentials.",
    },
    {
      id: "saree-002",
      sellerId: "seller-2",
      title: "Handwoven Cotton Saree",
      desc: "Traditional pit-loom cotton saree crafted by the Kutch artisan collective with natural vegetable dyes.",
      category: "Clothing",
      pricePol: 0.048,
      inrPrice: 2400,
      stock: 11,
      rating: 4.9,
      reviews: 37,
      img: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=900",
      claims: [
        { text: "Handloom", status: "verified", reason: "Verified via Handloom Mark credential (VC-2026-SAREE-HND).", credId: "VC-2026-SAREE-HND" },
        { text: "100% Cotton", status: "verified", reason: "Material composition verified in VC-2026-SAREE-HND.", credId: "VC-2026-SAREE-HND" },
      ],
      risk: "low",
      summary: "All clothing claims verified by signed Handloom Mark credential.",
    },
    {
      id: "bag-002",
      sellerId: "seller-2",
      title: "Handwoven Jute Tote Bag",
      desc: "Eco-friendly jute tote bag. Demonstrates a credential mismatch where a synthetic-polymer certificate was attached for a '100% Biodegradable' claim.",
      category: "Handmade Products",
      pricePol: 0.041,
      inrPrice: 890,
      stock: 19,
      rating: 4.3,
      reviews: 18,
      img: "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?w=900",
      claims: [
        { text: "Handwoven", status: "verified", reason: "Supported by VC-2026-JUTE-MISMATCH.", credId: "VC-2026-JUTE-MISMATCH" },
        { text: "100% Biodegradable", status: "mismatch", reason: "Attached credential is for Synthetic Polymer Packaging, conflicting with biodegradable claim.", credId: "VC-2026-JUTE-MISMATCH" },
      ],
      risk: "high",
      summary: "Credential mismatch detected on '100% Biodegradable'.",
    },
    {
      id: "craft-004",
      sellerId: "seller-3",
      title: "Artisan Terracotta Tea Set",
      desc: "Handcrafted terracotta tea set. Demonstrates instant buyer protection when an issuer revokes a product credential.",
      category: "Handicrafts",
      pricePol: 0.018,
      inrPrice: 720,
      stock: 0,
      rating: 3.9,
      reviews: 8,
      img: "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?w=900",
      claims: [
        { text: "Handmade", status: "revoked", reason: "Issuer revoked VC-2026-VASE-REVOKED due to audit discrepancy.", credId: "VC-2026-VASE-REVOKED" },
      ],
      risk: "high",
      summary: "Credential revoked by issuer. Escrow checkout disabled.",
    },
    {
      id: "coffee-005",
      sellerId: "seller-1",
      title: "Single-Origin Coffee Beans",
      desc: "Medium-roast Arabica coffee beans from Chikmagalur. Supporting origin credential has expired and requires renewal.",
      category: "Food and Agriculture",
      pricePol: 0.029,
      inrPrice: 490,
      stock: 22,
      rating: 4.2,
      reviews: 11,
      img: "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=900",
      claims: [
        { text: "Single-Origin", status: "expired", reason: "Credential VC-2026-COFFEE-EXP expired 30 days ago.", credId: "VC-2026-COFFEE-EXP" },
      ],
      risk: "medium",
      summary: "Supporting credential has expired; buyer advised to check renewal.",
    },
    {
      id: "solar-007",
      sellerId: "seller-3",
      title: "Portable 20W Solar Lantern & Charger",
      desc: "Compact off-grid solar lantern with USB-C fast charging for rural artisans and travelers.",
      category: "Electronics",
      pricePol: 0.045,
      inrPrice: 1850,
      stock: 14,
      rating: 4.7,
      reviews: 16,
      img: "https://images.unsplash.com/photo-1509391366360-2e959784a276?w=900",
      claims: [
        { text: "BIS Certified", status: "verified", reason: "Supported by VC-2026-SOLAR-TECH.", credId: "VC-2026-SOLAR-TECH" },
        { text: "20W Solar Output", status: "verified", reason: "Verified lab test claim in VC-2026-SOLAR-TECH.", credId: "VC-2026-SOLAR-TECH" },
      ],
      risk: "low",
      summary: "All technical safety claims backed by signed BIS certificate.",
    },
    {
      id: "bamboo-008",
      sellerId: "seller-4",
      title: "Unverified Bamboo Desk Organizer",
      desc: "Listed by an unverified seller without attached credentials to demonstrate how TrustCart flags unverified listings.",
      category: "Other Products",
      pricePol: 0.014,
      inrPrice: 380,
      stock: 30,
      rating: 4.0,
      reviews: 5,
      img: "https://images.unsplash.com/photo-1544816155-12df9643f363?w=900",
      claims: [
        { text: "100% Sustainable Bamboo", status: "unverified", reason: "Seller has not attached any supporting credential.", credId: null },
      ],
      risk: "high",
      summary: "Unverified seller and zero attached credentials.",
    },
  ];

  for (const p of productSeeds) {
    db.prepare(
      `INSERT OR IGNORE INTO products
       (id, seller_id, title, description, category, price_pol, inr_price, stock, rating, review_count, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)`
    ).run(p.id, p.sellerId, p.title, p.desc, p.category, p.pricePol, p.inrPrice, p.stock, p.rating, p.reviews, now);

    db.prepare("INSERT OR IGNORE INTO product_images (id, product_id, image_url, sort_order) VALUES (?, ?, ?, 0)").run(
      `img-${p.id}`,
      p.id,
      p.img
    );

    p.claims.forEach((c, idx) => {
      db.prepare(
        "INSERT OR IGNORE INTO product_claims (id, product_id, claim_text, status, reason, credential_id) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(`clm-${p.id}-${idx}`, p.id, c.text, c.status, c.reason, c.credId);
    });

    db.prepare(
      "INSERT OR IGNORE INTO verification_reports (id, product_id, engine, overall_risk, summary, report_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(
      `rep-${p.id}`,
      p.id,
      "TrustCart Rule + VC Verifier",
      p.risk,
      p.summary,
      JSON.stringify({ product: p.title, claims: p.claims, overallRisk: p.risk }),
      now
    );
  }

  // Sample Orders & Escrow Transactions
  const sampleOrders = [
    {
      id: "order-1001",
      productId: "coconut-001",
      buyer: buyerWallet,
      seller: seller1Wallet,
      amount: 0.035,
      status: "SHIPPED",
      tx: "0x8d4f2a0b6c7e9f1234567890abcdef1234567890abcdef1234567890abcdef12",
    },
    {
      id: "order-1002",
      productId: "saree-002",
      buyer: buyerWallet,
      seller: seller2Wallet,
      amount: 0.048,
      status: "FUNDED",
      tx: "0x7c3e2a0b6c7e9f1234567890abcdef1234567890abcdef1234567890abcdef34",
    },
    {
      id: "order-1003",
      productId: "honey-001",
      buyer: buyerWallet,
      seller: seller1Wallet,
      amount: 0.032,
      status: "DELIVERED",
      tx: "0x6b2d2a0b6c7e9f1234567890abcdef1234567890abcdef1234567890abcdef56",
    },
  ];

  for (const o of sampleOrders) {
    db.prepare(
      `INSERT OR IGNORE INTO orders
       (id, product_id, buyer_wallet, seller_wallet, amount_pol, payment_mode, escrow_status, tx_hash, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'simulated', ?, ?, ?, ?)`
    ).run(o.id, o.productId, o.buyer, o.seller, o.amount, o.status, o.tx, now, now);

    db.prepare(
      `INSERT OR IGNORE INTO escrow_transactions
       (id, order_id, action, actor_wallet, amount_pol, payment_mode, tx_hash, created_at)
       VALUES (?, ?, ?, ?, ?, 'simulated', ?, ?)`
    ).run(`etx-${o.id}`, o.id, `ESCROW_${o.status}`, o.buyer, o.amount, o.tx, now);
  }

  db.prepare(
    "INSERT OR IGNORE INTO admin_activity (id, actor_wallet, action, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(
    "act-seed-1",
    issuerWallet,
    "CREDENTIAL_REVOKED",
    "VC-2026-VASE-REVOKED",
    "Revoked Artisan Craft Guild Credential during periodic audit.",
    now
  );
}

export async function getAllProducts(
  includeDrafts = false,
  viewerUserId: string | null = null,
  includeEphemeral = false
): Promise<ProductRecord[]> {
  await ensureSeeded();
  const db = getDb();
  const whereClause = includeEphemeral
    ? includeDrafts
      ? "WHERE 1=1"
      : "WHERE p.status = 'published'"
    : `WHERE (p.ephemeral_user_id IS NULL OR p.ephemeral_user_id = ?) ${
        includeDrafts ? "" : "AND p.status = 'published'"
      }`;
  const stmt = db.prepare(
    `SELECT p.*, sp.shop_name, sp.location, sp.verified as seller_verified, sp.rating as seller_rating,
            u.wallet_address as seller_wallet, u.did as seller_did
     FROM products p
     JOIN seller_profiles sp ON p.seller_id = sp.id
     JOIN users u ON sp.user_id = u.id
     ${whereClause}
     ORDER BY p.created_at DESC`
  );
  const rows = (includeEphemeral ? stmt.all() : stmt.all(viewerUserId || "")) as Record<string, unknown>[];

  return rows.map((r) => hydrateProduct(db, r));
}

export async function getProductById(id: string): Promise<ProductRecord | null> {
  await ensureSeeded();
  const db = getDb();
  const row = db
    .prepare(
      `SELECT p.*, sp.shop_name, sp.location, sp.verified as seller_verified, sp.rating as seller_rating,
              u.wallet_address as seller_wallet, u.did as seller_did
       FROM products p
       JOIN seller_profiles sp ON p.seller_id = sp.id
       JOIN users u ON sp.user_id = u.id
       WHERE p.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;

  return row ? hydrateProduct(db, row) : null;
}

function hydrateProduct(db: Database.Database, r: Record<string, unknown>): ProductRecord {
  const productId = String(r.id);
  const imgs = db
    .prepare("SELECT image_url FROM product_images WHERE product_id = ? ORDER BY sort_order ASC")
    .all(productId) as { image_url: string }[];

  const claimRows = db
    .prepare("SELECT id, product_id, claim_text, status, reason, credential_id FROM product_claims WHERE product_id = ?")
    .all(productId) as {
    id: string;
    product_id: string;
    claim_text: string;
    status: ClaimVerificationState;
    reason: string;
    credential_id: string | null;
  }[];

  // Cross-check live revocation/expiration on attached credentials
  const credIds = Array.from(new Set(claimRows.map((c) => c.credential_id).filter(Boolean))) as string[];
  const credentials = credIds
    .map((cid) => getCredentialByIdSync(db, cid))
    .filter((c): c is CredentialRecord => c !== null);

  const claims: ProductClaimRecord[] = claimRows.map((c) => {
    const linked = credentials.find((cr) => cr.id === c.credential_id);
    let effectiveStatus = c.status;
    let reason = c.reason;
    if (linked?.revoked) {
      effectiveStatus = "revoked";
      reason = `Credential ${linked.id} was revoked${linked.revocationReason ? `: ${linked.revocationReason}` : "."}`;
    } else if (linked && new Date(linked.expiresAt).getTime() < Date.now() && effectiveStatus === "verified") {
      effectiveStatus = "expired";
      reason = `Credential ${linked.id} expired on ${linked.expiresAt.slice(0, 10)}.`;
    }
    return {
      id: c.id,
      productId: c.product_id,
      claimText: c.claim_text,
      status: effectiveStatus,
      reason,
      credentialId: c.credential_id,
    };
  });

  let trustStatus: ProductRecord["trustStatus"] = "unverified";
  if (claims.some((c) => c.status === "revoked")) trustStatus = "revoked";
  else if (claims.some((c) => c.status === "expired")) trustStatus = "expired";
  else if (claims.length > 0 && claims.every((c) => c.status === "verified")) trustStatus = "verified";
  else if (claims.some((c) => c.status === "verified")) trustStatus = "partial";

  const reportRow = db
    .prepare(
      "SELECT id, engine, overall_risk, summary, report_json, created_at FROM verification_reports WHERE product_id = ? ORDER BY created_at DESC LIMIT 1"
    )
    .get(productId) as
    | { id: string; engine: string; overall_risk: "low" | "medium" | "high"; summary: string; report_json: string; created_at: string }
    | undefined;

  return {
    id: productId,
    sellerId: String(r.seller_id),
    sellerName: String(r.shop_name),
    sellerWallet: String(r.seller_wallet),
    sellerDid: String(r.seller_did),
    sellerVerified: Boolean(r.seller_verified),
    sellerLocation: String(r.location),
    sellerRating: Number(r.seller_rating),
    title: String(r.title),
    description: String(r.description),
    category: r.category as ProductCategory,
    pricePol: Number(r.price_pol),
    inrPrice: Number(r.inr_price),
    stock: Number(r.stock),
    rating: Number(r.rating),
    reviewCount: Number(r.review_count),
    status: r.status as "published" | "draft",
    trustStatus,
    imageUrl: imgs[0]?.image_url || "https://images.unsplash.com/photo-1587049352851-8d4e89133924?w=900",
    images: imgs.map((i) => i.image_url),
    claims,
    credentials,
    latestAiReport: reportRow
      ? {
          id: reportRow.id,
          engine: reportRow.engine,
          overallRisk: reportRow.overall_risk,
          summary: reportRow.summary,
          createdAt: reportRow.created_at,
          reportJson: JSON.parse(reportRow.report_json),
        }
      : null,
    createdAt: String(r.created_at),
  };
}

export function getCredentialByIdSync(db: Database.Database, id: string): CredentialRecord | null {
  const row = db
    .prepare(
      `SELECT c.*, cr.revoked_at, cr.reason as revocation_reason
       FROM credentials c
       LEFT JOIN credential_revocations cr ON c.id = cr.credential_id
       WHERE c.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;
  if (!row) return null;
  return mapCredentialRow(row);
}

export async function getAllCredentials(): Promise<CredentialRecord[]> {
  await ensureSeeded();
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT c.*, cr.revoked_at, cr.reason as revocation_reason
       FROM credentials c
       LEFT JOIN credential_revocations cr ON c.id = cr.credential_id
       ORDER BY c.issued_at DESC`
    )
    .all() as Record<string, unknown>[];
  return rows.map(mapCredentialRow);
}

function mapCredentialRow(row: Record<string, unknown>): CredentialRecord {
  return {
    id: String(row.id),
    credentialType: row.credential_type as "SellerCredential" | "ProductCredential",
    name: String(row.name),
    issuerDid: String(row.issuer_did),
    issuerName: String(row.issuer_name),
    holderDid: String(row.holder_did),
    subjectId: String(row.subject_id),
    claims: JSON.parse(String(row.claims_json)),
    issuedAt: String(row.issued_at),
    expiresAt: String(row.expires_at),
    revoked: Boolean(row.revoked_at),
    revokedAt: row.revoked_at ? String(row.revoked_at) : null,
    revocationReason: row.revocation_reason ? String(row.revocation_reason) : null,
    jwt: String(row.jwt),
    vcJson: JSON.parse(String(row.vc_json)),
    isDemo: Boolean(row.is_demo),
    onChainTxHash: row.on_chain_tx_hash ? String(row.on_chain_tx_hash) : null,
  };
}

export async function getAllOrders(
  viewerUserId: string | null = null,
  includeEphemeral = false
): Promise<OrderRecord[]> {
  await ensureSeeded();
  const db = getDb();
  const whereClause = includeEphemeral ? "" : "WHERE (o.ephemeral_user_id IS NULL OR o.ephemeral_user_id = ?)";
  const stmt = db.prepare(
    `SELECT o.*, p.title as product_title, p.inr_price, sp.shop_name,
            (SELECT image_url FROM product_images WHERE product_id = p.id LIMIT 1) as product_image
     FROM orders o
     JOIN products p ON o.product_id = p.id
     JOIN seller_profiles sp ON p.seller_id = sp.id
     ${whereClause}
     ORDER BY o.created_at DESC`
  );
  const rows = (includeEphemeral ? stmt.all() : stmt.all(viewerUserId || "")) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    productId: String(r.product_id),
    productTitle: String(r.product_title),
    productImage: String(r.product_image || ""),
    buyerWallet: String(r.buyer_wallet),
    sellerWallet: String(r.seller_wallet),
    sellerName: String(r.shop_name),
    amountPol: Number(r.amount_pol),
    inrPrice: Number(r.inr_price),
    paymentMode: r.payment_mode as "onchain" | "simulated",
    escrowStatus: r.escrow_status as OrderRecord["escrowStatus"],
    txHash: String(r.tx_hash),
    onChainOrderId: r.on_chain_order_id ? String(r.on_chain_order_id) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

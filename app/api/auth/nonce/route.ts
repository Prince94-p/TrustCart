import { NextResponse } from "next/server";
import { generateNonce } from "siwe";
import { getDb, ensureSeeded } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const db = getDb();
    const nonce = generateNonce();
    db.prepare("INSERT INTO siwe_nonces (nonce, created_at) VALUES (?, ?)").run(nonce, Date.now());
    // Clean up nonces older than 15 minutes
    db.prepare("DELETE FROM siwe_nonces WHERE created_at < ?").run(Date.now() - 15 * 60 * 1000);
    return NextResponse.json({ nonce });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate nonce" },
      { status: 500 }
    );
  }
}

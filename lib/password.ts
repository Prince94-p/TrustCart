import crypto from "crypto";

const LEGACY_SALT = process.env.SESSION_SECRET || "trustcart-salt";

/**
 * Hashes a password with a per-user random 16-byte salt using scrypt.
 * Format: "<hex-salt>:<hex-derived-key>"
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

/**
 * Verifies a password against either the salted "<salt>:<hash>" format
 * or the legacy static-salt hex digest for existing accounts.
 */
export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash) return false;

  if (storedHash.includes(":")) {
    const [salt, expectedHex] = storedHash.split(":");
    if (!salt || !expectedHex) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  }

  // Legacy static-salt fallback
  const legacyDerived = crypto.scryptSync(password, LEGACY_SALT, 64);
  const expected = Buffer.from(storedHash, "hex");
  return legacyDerived.length === expected.length && crypto.timingSafeEqual(legacyDerived, expected);
}

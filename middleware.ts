import { NextRequest, NextResponse } from "next/server";

const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const MAX_API_BODY_BYTES = 2_500_000; // 2.5 MB DoS payload guard

interface EdgeBucket {
  count: number;
  resetAt: number;
}

const apiBuckets = new Map<string, EdgeBucket>();

function getClientIp(req: NextRequest): string {
  // Prefer platform-provided req.ip to resist X-Forwarded-For IP spoofing
  if (req.ip) return req.ip;
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((s) => s.trim()).filter(Boolean);
    // Rightmost entry is appended by the trusted edge proxy
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return "local";
}

function checkGlobalApiRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowMs = 60_000;
  const limit = 150;
  const bucket = apiBuckets.get(ip);

  if (!bucket || bucket.resetAt <= now) {
    apiBuckets.set(ip, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (bucket.count >= limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  bucket.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function middleware(req: NextRequest) {
  // 1. HTTP Request Smuggling guard: reject ambiguous Content-Length + Transfer-Encoding
  if (req.headers.has("content-length") && req.headers.has("transfer-encoding")) {
    return NextResponse.json(
      { error: "Ambiguous request framing rejected" },
      { status: 400 }
    );
  }

  if (req.nextUrl.pathname.startsWith("/api/")) {
    // 2. DoS Payload Size Guard
    const cl = Number(req.headers.get("content-length") || "0");
    if (Number.isFinite(cl) && cl > MAX_API_BODY_BYTES) {
      return NextResponse.json(
        { error: "Request payload exceeds maximum allowed size" },
        { status: 413 }
      );
    }

    // 3. Global API Rate Limiting (DoS / DDoS app-layer throttling, excluding health probe)
    if (req.nextUrl.pathname !== "/api/health") {
      const ip = getClientIp(req);
      const rl = checkGlobalApiRateLimit(ip);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: `Rate limit exceeded. Retry after ${rl.retryAfterSec}s.` },
          { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
        );
      }
    }

    // 4. CSRF Origin verification for state-changing API requests
    if (STATE_CHANGING_METHODS.has(req.method)) {
      const origin = req.headers.get("origin");
      const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
      if (origin && host) {
        try {
          const originHost = new URL(origin).host.toLowerCase();
          if (originHost !== host.toLowerCase()) {
            return NextResponse.json(
              { error: "Cross-site request blocked (CSRF Origin mismatch)" },
              { status: 403 }
            );
          }
        } catch {
          return NextResponse.json({ error: "Invalid Origin header" }, { status: 403 });
        }
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};

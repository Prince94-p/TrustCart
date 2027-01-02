const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /^metadata\.google\.internal$/i,
];

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i;
const MAX_DATA_IMAGE_LENGTH = 2_000_000; // ~1.5 MB base64 cap

/**
 * Validates and sanitizes user-supplied URLs to prevent XSS (javascript:/data:text/html)
 * and unrestricted data-URI uploads.
 */
export function sanitizeSafeUrl(
  rawUrl: string | undefined | null,
  options: { allowRelative?: boolean; allowImageDataUrl?: boolean } = {}
): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (options.allowRelative && trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  if (options.allowImageDataUrl && trimmed.startsWith("data:")) {
    if (trimmed.length <= MAX_DATA_IMAGE_LENGTH && SAFE_DATA_IMAGE_RE.test(trimmed)) {
      return trimmed;
    }
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * SSRF protection: blocks private, loopback, and cloud metadata IP/host targets
 * before performing server-side outbound HTTP requests.
 */
export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return !PRIVATE_HOST_PATTERNS.some((re) => re.test(host));
  } catch {
    return false;
  }
}

/**
 * Open Redirect protection: allows only internal relative paths starting with "/"
 * (blocking "//evil.com", "https://...", or "javascript:...").
 */
export function sanitizeRedirectPath(rawPath: string | undefined | null, fallback = "/"): string {
  if (!rawPath) return fallback;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  return trimmed;
}

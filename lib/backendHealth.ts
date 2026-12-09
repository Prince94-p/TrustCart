export const BACKEND_READY_EVENT = "trustcart-backend-ready";
export const BACKEND_WAKING_EVENT = "trustcart-backend-waking";
export const HEALTH_ENDPOINT = "/api/health";

const WAKING_STATUS_CODES = new Set([502, 503, 504]);

export async function checkBackendHealth(timeoutMs = 5000): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(HEALTH_ENDPOINT, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return false;
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) return false;
    const data = (await res.json()) as { ok?: boolean };
    return Boolean(data?.ok);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export function notifyBackendWaking(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(BACKEND_WAKING_EVENT));
  }
}

export function waitForBackendReady(signal?: AbortSignal): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (signal?.aborted) return Promise.resolve(false);

  return new Promise<boolean>((resolve) => {
    const onReady = () => {
      cleanup();
      resolve(true);
    };
    const onAbort = () => {
      cleanup();
      resolve(false);
    };
    const cleanup = () => {
      window.removeEventListener(BACKEND_READY_EVENT, onReady);
      signal?.removeEventListener("abort", onAbort);
    };

    window.addEventListener(BACKEND_READY_EVENT, onReady, { once: true });
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function isJsonResponse(res: Response): boolean {
  const contentType = res.headers.get("content-type") || "";
  return contentType.includes("application/json");
}

/**
 * Fetches JSON from a GET endpoint, automatically triggering the backend
 * wakeup flow and retrying once the backend reports healthy if a cold-start
 * network error or 502/503/504 response occurs.
 */
export async function fetchJsonWithWakeup<T>(
  url: string,
  init?: RequestInit
): Promise<T> {
  const method = (init?.method || "GET").toUpperCase();
  const canAutoRetry = method === "GET";

  try {
    const res = await fetch(url, init);
    if (canAutoRetry && (WAKING_STATUS_CODES.has(res.status) || (!res.ok && !isJsonResponse(res)))) {
      notifyBackendWaking();
      const ready = await waitForBackendReady(init?.signal ?? undefined);
      if (!ready) {
        throw new Error(`Request aborted while waiting for backend (${res.status})`);
      }
      const retryRes = await fetch(url, init);
      if (!retryRes.ok) {
        throw new Error(`Request failed with status ${retryRes.status}`);
      }
      return (await retryRes.json()) as T;
    }

    if (!res.ok) {
      throw new Error(`Request failed with status ${res.status}`);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    if (!canAutoRetry) {
      throw err;
    }
    notifyBackendWaking();
    const ready = await waitForBackendReady(init?.signal ?? undefined);
    if (!ready) {
      throw err;
    }
    const retryRes = await fetch(url, init);
    if (!retryRes.ok) {
      throw new Error(`Request failed with status ${retryRes.status}`);
    }
    return (await retryRes.json()) as T;
  }
}

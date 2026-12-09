"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Server, X } from "lucide-react";
import {
  BACKEND_READY_EVENT,
  BACKEND_WAKING_EVENT,
  checkBackendHealth,
} from "@/lib/backendHealth";

export type BackendStatus = "checking" | "waking" | "ready";

interface BackendStatusContextValue {
  status: BackendStatus;
  isReady: boolean;
  isWaking: boolean;
}

const BackendStatusContext = createContext<BackendStatusContextValue>({
  status: "checking",
  isReady: false,
  isWaking: false,
});

export function useBackendStatus(): BackendStatusContextValue {
  return useContext(BackendStatusContext);
}

const SLOW_RESPONSE_THRESHOLD_MS = 1200;
const HEALTH_POLL_INTERVAL_MS = 2500;
const HEALTH_TIMEOUT_MS = 5000;

export function BackendWakeupProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<BackendStatus>("checking");
  const [dismissed, setDismissed] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const mountedRef = useRef(true);
  const pollingRef = useRef(false);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (slowTimerRef.current) {
      clearTimeout(slowTimerRef.current);
      slowTimerRef.current = null;
    }
  }, []);

  const markReady = useCallback(() => {
    if (!mountedRef.current) return;
    clearTimers();
    pollingRef.current = false;
    setStatus("ready");
    setDismissed(false);
    setElapsedSeconds(0);
    window.dispatchEvent(new CustomEvent(BACKEND_READY_EVENT));
  }, [clearTimers]);

  const runHealthCycle = useCallback(
    async (isInitialCheck: boolean) => {
      if (!mountedRef.current || pollingRef.current) return;
      pollingRef.current = true;

      if (isInitialCheck) {
        slowTimerRef.current = setTimeout(() => {
          if (mountedRef.current && pollingRef.current) {
            setStatus((prev) => (prev === "ready" ? prev : "waking"));
          }
        }, SLOW_RESPONSE_THRESHOLD_MS);
      }

      const healthy = await checkBackendHealth(HEALTH_TIMEOUT_MS);

      if (!mountedRef.current) return;

      if (slowTimerRef.current) {
        clearTimeout(slowTimerRef.current);
        slowTimerRef.current = null;
      }

      pollingRef.current = false;

      if (healthy) {
        markReady();
      } else {
        setStatus("waking");
        pollTimerRef.current = setTimeout(() => {
          void runHealthCycle(false);
        }, HEALTH_POLL_INTERVAL_MS);
      }
    },
    [markReady]
  );

  useEffect(() => {
    mountedRef.current = true;
    void runHealthCycle(true);

    const onBackendWaking = () => {
      if (!mountedRef.current) return;
      setDismissed(false);
      setStatus((prev) => {
        if (prev === "waking") return prev;
        return "waking";
      });
      if (!pollingRef.current) {
        if (pollTimerRef.current) {
          clearTimeout(pollTimerRef.current);
          pollTimerRef.current = null;
        }
        void runHealthCycle(false);
      }
    };

    window.addEventListener(BACKEND_WAKING_EVENT, onBackendWaking);
    return () => {
      mountedRef.current = false;
      clearTimers();
      window.removeEventListener(BACKEND_WAKING_EVENT, onBackendWaking);
    };
  }, [clearTimers, runHealthCycle]);

  useEffect(() => {
    if (status !== "waking") {
      setElapsedSeconds(0);
      return;
    }
    const interval = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [status]);

  const showPopup = status === "waking" && !dismissed;

  return (
    <BackendStatusContext.Provider
      value={{
        status,
        isReady: status === "ready",
        isWaking: status === "waking",
      }}
    >
      {children}

      <AnimatePresence>
        {showPopup && (
          <div
            className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[410px] z-50 pointer-events-none"
            role="status"
            aria-live="polite"
            aria-label="Backend startup status"
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.97 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto relative overflow-hidden rounded-2xl bg-[#f8f9fb]/95 backdrop-blur-md border border-neutral-200/90 shadow-xl shadow-neutral-900/10 p-4 sm:p-5"
            >
              <div className="flex items-start gap-3.5">
                <div className="shrink-0 relative flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 border border-blue-200/80 text-blue-600 shadow-sm">
                  <Loader2 size={20} className="animate-spin" />
                </div>

                <div className="flex-1 min-w-0 pr-5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-600">
                      <Server size={11} />
                      Server Waking Up
                    </span>
                    {elapsedSeconds > 0 && (
                      <span className="text-[11px] font-mono text-neutral-400">
                        {elapsedSeconds}s
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-sm font-medium text-neutral-800 leading-snug">
                    Images are getting ready! Backend is waking up. Please wait 15–20 seconds while we get things ready.
                  </p>

                  <p className="mt-2 text-[11px] text-neutral-500">
                    Checking server availability automatically… You can continue browsing.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setDismissed(true)}
                  aria-label="Dismiss notification"
                  className="absolute top-3 right-3 rounded-lg p-1 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-200/60 transition"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="mt-3.5 h-1 w-full overflow-hidden rounded-full bg-neutral-200/80">
                <motion.div
                  className="h-full w-1/3 rounded-full bg-gradient-to-r from-blue-500 via-blue-600 to-indigo-500"
                  animate={{ x: ["-100%", "350%"] }}
                  transition={{
                    repeat: Infinity,
                    duration: 1.6,
                    ease: "easeInOut",
                  }}
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </BackendStatusContext.Provider>
  );
}

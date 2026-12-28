"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  useAccount,
  useChainId,
  useConnect,
  useDisconnect,
  useSignMessage,
  useSwitchChain,
} from "wagmi";
import { SiweMessage } from "siwe";
import { AMOY_CHAIN_ID } from "@/lib/wagmi";
import { SessionUser, UserRole } from "@/lib/types";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync } = useSwitchChain();
  const { signMessageAsync } = useSignMessage();

  const [authTab, setAuthTab] = useState<"email" | "wallet">("email");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [role, setRole] = useState<"buyer" | "seller">("buyer");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [shopName, setShopName] = useState("");
  const [shopLocation, setShopLocation] = useState("India");

  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadSession = async () => {
    const res = await fetch("/api/auth/session");
    const data = await res.json();
    setSessionUser(data.user || null);
  };

  useEffect(() => {
    loadSession();
  }, []);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          email,
          password,
          fullName,
          role,
          shopName,
          shopLocation,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Authentication failed");

      setSessionUser(data.user);
      window.dispatchEvent(new Event("trustcart-auth-change"));
      toast.success(
        data.user.role === "admin"
          ? "Signed in as TrustCart Admin"
          : mode === "register"
          ? "Account created!"
          : "Signed in successfully!"
      );
      if (data.user.role === "admin") router.push("/admin");
      else if (data.user.role === "seller") router.push("/seller/dashboard");
      else router.push("/marketplace");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSiweLogin = async () => {
    if (!address) {
      toast.error("Connect your MetaMask wallet first");
      return;
    }
    setSubmitting(true);
    try {
      if (chainId !== AMOY_CHAIN_ID) {
        await switchChainAsync({ chainId: AMOY_CHAIN_ID });
      }
      const nonceRes = await fetch("/api/auth/nonce");
      const { nonce } = await nonceRes.json();

      const message = new SiweMessage({
        domain: window.location.host,
        address,
        statement: `Sign in to TrustCart (${role.toUpperCase()}) on Polygon Amoy Testnet.`,
        uri: window.location.origin,
        version: "1",
        chainId: AMOY_CHAIN_ID,
        nonce,
      }).prepareMessage();

      const signature = await signMessageAsync({ message });

      const verifyRes = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, signature, role }),
      });
      const data = await verifyRes.json();
      if (!verifyRes.ok) throw new Error(data.error || "SIWE verification failed");

      setSessionUser(data.user);
      window.dispatchEvent(new Event("trustcart-auth-change"));
      toast.success("Authenticated with SIWE!");
      router.push(data.user.role === "seller" ? "/seller/dashboard" : "/marketplace");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "SIWE sign-in cancelled or failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoRole: UserRole) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: demoRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Demo login failed");
      setSessionUser(data.user);
      window.dispatchEvent(new Event("trustcart-auth-change"));
      toast.success(`Entered Demo ${demoRole.toUpperCase()} mode`);
      router.push(demoRole === "seller" ? "/seller/dashboard" : "/marketplace");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Demo login failed");
    } finally {
      setSubmitting(false);
    }
  };

  const logout = async () => {
    await fetch("/api/auth/session", { method: "DELETE" });
    setSessionUser(null);
    window.dispatchEvent(new Event("trustcart-auth-change"));
    toast.info("Signed out");
  };

  return (
    <div className="max-w-5xl mx-auto py-8">
      <div className="grid lg:grid-cols-12 gap-7 items-stretch">
        {/* Left Identity Panel */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden lg:col-span-5 rounded-3xl bg-gradient-to-br from-white via-[#f8fafc] to-[#eff3f8] border border-slate-200/80 shadow-[0_12px_36px_-12px_rgba(15,23,42,0.08)] p-8 flex flex-col justify-between"
        >
          {/* Subtle geometric network background */}
          <svg
            aria-hidden="true"
            viewBox="0 0 260 220"
            className="pointer-events-none absolute -top-4 -right-4 w-64 h-56 text-slate-300/70"
            fill="none"
          >
            <g stroke="currentColor" strokeWidth="1">
              <line x1="70" y1="20" x2="145" y2="55" />
              <line x1="145" y1="55" x2="215" y2="30" />
              <line x1="145" y1="55" x2="120" y2="120" />
              <line x1="145" y1="55" x2="210" y2="110" />
              <line x1="215" y1="30" x2="245" y2="85" />
              <line x1="210" y1="110" x2="245" y2="85" />
              <line x1="120" y1="120" x2="210" y2="110" />
              <line x1="120" y1="120" x2="165" y2="180" />
              <line x1="210" y1="110" x2="165" y2="180" />
              <line x1="70" y1="20" x2="45" y2="85" />
              <line x1="45" y1="85" x2="120" y2="120" />
              <line x1="210" y1="110" x2="245" y2="165" />
            </g>
            <g fill="currentColor">
              <circle cx="70" cy="20" r="2.5" />
              <circle cx="145" cy="55" r="3" />
              <circle cx="215" cy="30" r="2.5" />
              <circle cx="245" cy="85" r="2.5" />
              <circle cx="210" cy="110" r="3" />
              <circle cx="120" cy="120" r="2.5" />
              <circle cx="45" cy="85" r="2" />
              <circle cx="165" cy="180" r="2.5" />
              <circle cx="245" cy="165" r="2" />
            </g>
          </svg>

          <div className="relative z-10">
            <span className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200/90 shadow-sm px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700">
              <Fingerprint size={13} className="text-slate-600" /> TrustCart Access
            </span>
            <h1 className="text-3xl font-extrabold text-slate-900 mt-6 leading-tight tracking-tight">
              {mode === "login" ? "Sign in to TrustCart" : "Create your account"}
            </h1>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              Buyers, Sellers, and Admins all sign in right here. Use Email & Password or connect MetaMask with SIWE
              on Polygon Amoy (Chain ID 80002).
            </p>
          </div>

          <div className="relative z-10 mt-8 rounded-2xl bg-white/85 backdrop-blur-sm border border-slate-200/80 shadow-sm p-5 text-xs space-y-2.5">
            <p className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <ShieldCheck size={16} className="text-emerald-600 shrink-0" /> Security Guarantees
            </p>
            <p className="text-slate-600 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
              Unified Buyer, Seller & Admin authentication
            </p>
            <p className="text-slate-600 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
              Never requests seed phrases or private keys
            </p>
            <p className="text-slate-600 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
              DID linked via did:pkh:eip155:80002
            </p>
          </div>
        </motion.div>

        {/* Right Controls */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="lg:col-span-7 flex flex-col justify-between gap-5"
        >
          {sessionUser && (
            <div className="rounded-2xl p-5 border border-emerald-200 bg-emerald-50/70 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase text-emerald-700">
                  Active Session · {sessionUser.role}
                </p>
                <p className="font-bold text-slate-900 mt-0.5">{sessionUser.displayName}</p>
                <p className="font-mono text-xs text-slate-500">{sessionUser.did}</p>
              </div>
              <button onClick={logout} className="btn btn-secondary text-xs">
                <LogOut size={14} /> Sign Out
              </button>
            </div>
          )}

          {/* Auth Method Switcher & Form Card */}
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-[0_12px_36px_-12px_rgba(15,23,42,0.08)] p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center rounded-full bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setAuthTab("email")}
                  className={`px-4 py-1.5 text-xs font-semibold rounded-full transition ${
                    authTab === "email"
                      ? "bg-slate-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Email & Password
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab("wallet")}
                  className={`px-4 py-1.5 text-xs font-semibold rounded-full transition ${
                    authTab === "wallet"
                      ? "bg-slate-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  MetaMask (SIWE)
                </button>
              </div>

              {authTab === "email" && (
                <div className="inline-flex items-center rounded-full bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setMode("login")}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-full transition ${
                      mode === "login"
                        ? "bg-slate-900 text-white shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("register")}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-full transition ${
                      mode === "register"
                        ? "bg-slate-900 text-white shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Register
                  </button>
                </div>
              )}
            </div>

            {authTab === "email" ? (
              <form onSubmit={handleEmailAuth} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email</label>
                  <div className="relative">
                    <Mail size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com (or admin@trustcart.demo)"
                      className="field pl-10 rounded-xl border-slate-200 bg-white"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700">Password</label>
                    {mode === "login" && (
                      <Link
                        href="/forgot-password"
                        className="text-xs font-medium text-blue-600 hover:text-blue-700 transition"
                      >
                        Forgot password?
                      </Link>
                    )}
                  </div>
                  <div className="relative">
                    <Lock size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="field pl-10 pr-10 rounded-xl border-slate-200 bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {mode === "register" && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
                      <div className="relative">
                        <User size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Ananya Sharma"
                          className="field pl-10 rounded-xl border-slate-200 bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">Account Role</label>
                      <div className="grid grid-cols-2 gap-3">
                        {(["buyer", "seller"] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setRole(r)}
                            className={`rounded-xl py-2.5 text-sm font-semibold border capitalize transition ${
                              role === r
                                ? "bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-600/20"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>

                    {role === "seller" && (
                      <div className="grid sm:grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                        <label className="block text-xs font-semibold text-slate-700">
                          Shop Name
                          <input
                            required
                            value={shopName}
                            onChange={(e) => setShopName(e.target.value)}
                            placeholder="Meera Handlooms"
                            className="field mt-1 rounded-xl border-slate-200 bg-white"
                          />
                        </label>
                        <label className="block text-xs font-semibold text-slate-700">
                          Location
                          <input
                            value={shopLocation}
                            onChange={(e) => setShopLocation(e.target.value)}
                            placeholder="Kutch, Gujarat"
                            className="field mt-1 rounded-xl border-slate-200 bg-white"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-full py-3.5 px-6 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 shadow-md shadow-blue-600/20 transition flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {submitting
                    ? "Please wait..."
                    : mode === "login"
                    ? "Sign In"
                    : "Create Account"}
                  <ArrowRight size={16} />
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">Select Role</label>
                  <div className="grid grid-cols-2 gap-3">
                    {(["buyer", "seller"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        className={`rounded-xl py-2.5 text-sm font-semibold border capitalize transition ${
                          role === r
                            ? "bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-600/20"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                {!isConnected ? (
                  <button
                    disabled={isPending}
                    onClick={() => {
                      const injected = connectors[0];
                      if (!injected) {
                        toast.error("MetaMask / injected wallet not found in this browser.");
                        return;
                      }
                      connect(
                        { connector: injected },
                        { onError: (e) => toast.error(e.message || "Connection rejected") }
                      );
                    }}
                    className="w-full rounded-full py-3.5 px-6 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 shadow-md shadow-blue-600/20 transition flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Wallet size={16} /> {isPending ? "Connecting MetaMask..." : "Connect MetaMask Wallet"}
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="text-slate-500">Connected Wallet</p>
                        <p className="font-mono font-bold text-slate-900">{address}</p>
                      </div>
                      <button onClick={() => disconnect()} className="text-red-600 font-semibold hover:underline">
                        Disconnect
                      </button>
                    </div>

                    {chainId !== AMOY_CHAIN_ID && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-center justify-between gap-2 text-xs text-amber-900">
                        <span className="flex items-center gap-1.5 font-semibold">
                          <AlertTriangle size={14} /> Switch to Polygon Amoy (80002)
                        </span>
                        <button onClick={() => switchChainAsync({ chainId: AMOY_CHAIN_ID })} className="font-bold underline">
                          Switch Network
                        </button>
                      </div>
                    )}

                    <button
                      disabled={submitting}
                      onClick={handleSiweLogin}
                      className="w-full rounded-full py-3.5 px-6 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 shadow-md shadow-blue-600/20 transition flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <CheckCircle2 size={16} /> {submitting ? "Verifying SIWE..." : "Sign SIWE Message"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Demo Logins (Buyer & Seller) */}
          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_6px_24px_-10px_rgba(15,23,42,0.06)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-sm text-slate-900">Demo Logins (Buyer &amp; Seller)</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  One-click instant login or fill credentials into the Email &amp; Password form
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoLogin("buyer")}
                  className="rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition disabled:opacity-60"
                >
                  Instant Demo Buyer
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoLogin("seller")}
                  className="rounded-xl bg-neutral-900 hover:bg-neutral-800 px-4 py-2 text-xs font-semibold text-white shadow-sm transition disabled:opacity-60"
                >
                  Instant Demo Seller
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-slate-800">Demo Buyer</p>
                  <p className="font-mono text-[11px] text-slate-500 truncate">buyer@trustcart.demo</p>
                  <p className="font-mono text-[11px] text-slate-400">Pass: Buyer@1234</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab("email");
                    setMode("login");
                    setEmail("buyer@trustcart.demo");
                    setPassword("Buyer@1234");
                    toast.info("Filled Demo Buyer credentials");
                  }}
                  className="rounded-lg border border-slate-200 bg-white hover:bg-slate-100 px-2.5 py-1.5 font-semibold text-slate-700 shrink-0"
                >
                  Fill
                </button>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-slate-800">Demo Seller</p>
                  <p className="font-mono text-[11px] text-slate-500 truncate">seller@trustcart.demo</p>
                  <p className="font-mono text-[11px] text-slate-400">Pass: Seller@1234</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab("email");
                    setMode("login");
                    setEmail("seller@trustcart.demo");
                    setPassword("Seller@1234");
                    toast.info("Filled Demo Seller credentials");
                  }}
                  className="rounded-lg border border-slate-200 bg-white hover:bg-slate-100 px-2.5 py-1.5 font-semibold text-slate-700 shrink-0"
                >
                  Fill
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

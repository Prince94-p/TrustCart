"use client";

import { useEffect, useState } from "react";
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
      <div className="grid lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Identity Panel */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-5 bg-slate-900 rounded-3xl p-8 text-white flex flex-col justify-between"
        >
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-blue-500/20 border border-blue-400/30 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-blue-300">
              <Fingerprint size={13} /> TrustCart Access
            </span>
            <h1 className="text-3xl font-extrabold mt-5 leading-tight">
              {mode === "login" ? "Sign in to TrustCart" : "Create your account"}
            </h1>
            <p className="text-sm text-slate-300 mt-3 leading-relaxed">
              Buyers, Sellers, and Admins all sign in right here. Use Email & Password or connect MetaMask with SIWE
              on Polygon Amoy (Chain ID 80002).
            </p>
          </div>

          <div className="mt-8 rounded-2xl bg-white/10 border border-white/15 p-4 text-xs space-y-2">
            <p className="font-bold text-white flex items-center gap-2">
              <ShieldCheck size={15} className="text-emerald-400" /> Security Guarantees
            </p>
            <p className="text-slate-300">• Unified Buyer, Seller & Admin authentication</p>
            <p className="text-slate-300">• Never requests seed phrases or private keys</p>
            <p className="text-slate-300">• DID linked via did:pkh:eip155:80002</p>
          </div>
        </motion.div>

        {/* Right Controls */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="lg:col-span-7 space-y-5"
        >
          {sessionUser && (
            <div className="card p-5 border-emerald-200 bg-emerald-50/60 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase text-emerald-700">
                  Active Session · {sessionUser.role}
                </p>
                <p className="font-bold text-neutral-900 mt-0.5">{sessionUser.displayName}</p>
                <p className="font-mono text-xs text-neutral-500">{sessionUser.did}</p>
              </div>
              <button onClick={logout} className="btn btn-secondary text-xs">
                <LogOut size={14} /> Sign Out
              </button>
            </div>
          )}

          {/* Auth Method Switcher */}
          <div className="card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="grid grid-cols-2 rounded-full bg-neutral-200/70 p-1 w-64">
                <button
                  type="button"
                  onClick={() => setAuthTab("email")}
                  className={`py-1.5 text-xs font-semibold rounded-full transition ${
                    authTab === "email" ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-600"
                  }`}
                >
                  Email & Password
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab("wallet")}
                  className={`py-1.5 text-xs font-semibold rounded-full transition ${
                    authTab === "wallet" ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-600"
                  }`}
                >
                  MetaMask (SIWE)
                </button>
              </div>

              {authTab === "email" && (
                <div className="grid grid-cols-2 rounded-full bg-neutral-200/70 p-1 w-44">
                  <button
                    type="button"
                    onClick={() => setMode("login")}
                    className={`py-1.5 text-xs font-semibold rounded-full transition ${
                      mode === "login" ? "bg-neutral-900 text-white" : "text-neutral-600"
                    }`}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("register")}
                    className={`py-1.5 text-xs font-semibold rounded-full transition ${
                      mode === "register" ? "bg-neutral-900 text-white" : "text-neutral-600"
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
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Email</label>
                  <div className="relative">
                    <Mail size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com (or admin@trustcart.demo)"
                      className="field pl-10"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Password</label>
                  <div className="relative">
                    <Lock size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="field pl-10"
                    />
                  </div>
                </div>

                {mode === "register" && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Full Name</label>
                      <div className="relative">
                        <User size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                        <input
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Ananya Sharma"
                          className="field pl-10"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Account Role</label>
                      <div className="grid grid-cols-2 gap-2">
                        {(["buyer", "seller"] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setRole(r)}
                            className={`rounded-xl py-2 text-sm font-semibold border capitalize transition ${
                              role === r
                                ? "bg-blue-600 text-white border-blue-600"
                                : "bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50"
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>

                    {role === "seller" && (
                      <div className="grid sm:grid-cols-2 gap-3 rounded-2xl border border-neutral-200 bg-neutral-100/60 p-4">
                        <label className="block text-xs font-semibold text-neutral-700">
                          Shop Name
                          <input
                            required
                            value={shopName}
                            onChange={(e) => setShopName(e.target.value)}
                            placeholder="Meera Handlooms"
                            className="field mt-1"
                          />
                        </label>
                        <label className="block text-xs font-semibold text-neutral-700">
                          Location
                          <input
                            value={shopLocation}
                            onChange={(e) => setShopLocation(e.target.value)}
                            placeholder="Kutch, Gujarat"
                            className="field mt-1"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full py-3"
                >
                  {submitting
                    ? "Please wait..."
                    : mode === "login"
                    ? "Sign In"
                    : "Create Account"}
                  <ArrowRight size={15} />
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-2">Select Role</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["buyer", "seller"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        className={`rounded-xl py-2.5 text-sm font-semibold border capitalize transition ${
                          role === r
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50"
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
                    className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full py-3"
                  >
                    <Wallet size={16} /> {isPending ? "Connecting MetaMask..." : "Connect MetaMask Wallet"}
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-xl bg-neutral-100 border border-neutral-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="text-neutral-500">Connected Wallet</p>
                        <p className="font-mono font-bold text-neutral-900">{address}</p>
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
                      className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full py-3"
                    >
                      <CheckCircle2 size={16} /> {submitting ? "Verifying SIWE..." : "Sign SIWE Message"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Quick Judge Demo Mode */}
          <div className="card p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold text-sm text-neutral-900">Quick Judge Demo</p>
              <p className="text-xs text-neutral-500">One-click synthetic session without registration</p>
            </div>
            <div className="flex gap-2">
              <button disabled={submitting} onClick={() => handleDemoLogin("buyer")} className="btn btn-secondary !py-2 !px-3.5 text-xs">
                Demo Buyer
              </button>
              <button disabled={submitting} onClick={() => handleDemoLogin("seller")} className="btn btn-secondary !py-2 !px-3.5 text-xs">
                Demo Seller
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import WalletConnect from "./WalletConnect";
import NotificationBell from "./NotificationBell";
import TrustCartLogo from "./TrustCartLogo";
import GlobalSearchBar from "./GlobalSearchBar";
import { SessionUser } from "@/lib/types";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";

const publicLinks = [
  { href: "/", label: "Home" },
  { href: "/#showcase", label: "Showcase" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/#about", label: "About" },
];

const buyerLinks = [
  { href: "/", label: "Home" },
  { href: "/marketplace", label: "Shop" },
  { href: "/buyer/dashboard", label: "My Orders" },
  { href: "/profile", label: "Profile" },
];

const sellerLinks = [
  { href: "/", label: "Home" },
  { href: "/seller/dashboard", label: "Dashboard" },
  { href: "/seller/products/new", label: "Add Product" },
  { href: "/seller/credentials", label: "Credentials" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/profile", label: "Profile" },
];

const adminLinks = [
  { href: "/", label: "Home" },
  { href: "/admin", label: "Admin Console" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/profile", label: "Profile" },
];

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [cartCount, setCartCount] = useState(0);

  const loadSession = () => {
    fetchJsonWithWakeup<{ user?: SessionUser | null }>("/api/auth/session")
      .then((d) => {
        setUser(d.user || null);
        if (d.user) {
          fetchJsonWithWakeup<{ items?: { quantity: number }[] }>("/api/cart")
            .then((c) => {
              const total = (c.items || []).reduce((sum, i) => sum + (i.quantity || 1), 0);
              setCartCount(total);
            })
            .catch(() => setCartCount(0));
        } else {
          setCartCount(0);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadSession();
    window.addEventListener("trustcart-auth-change", loadSession);
    return () => window.removeEventListener("trustcart-auth-change", loadSession);
  }, [pathname]);

  useEffect(() => {
    if (!user?.isDemo) return;
    const onUnload = () => {
      navigator.sendBeacon("/api/auth/cleanup");
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [user?.isDemo]);

  const handleLogout = async () => {
    await fetch("/api/auth/session", { method: "DELETE" });
    setUser(null);
    window.dispatchEvent(new Event("trustcart-auth-change"));
    toast.info("Logged out of TrustCart");
    router.push("/");
  };

  const visibleLinks = !user
    ? publicLinks
    : user.role === "seller"
    ? sellerLinks
    : user.role === "admin"
    ? adminLinks
    : buyerLinks;

  return (
    <div className="sticky top-0 z-40 px-4 pt-3 pb-2 pointer-events-none">
      <header className="pointer-events-auto mx-auto max-w-7xl rounded-full bg-[#f7f8fb]/92 backdrop-blur-md border border-neutral-300/70 shadow-sm px-4 sm:px-5 h-14 flex items-center justify-between gap-3">
        <Link href="/" className="shrink-0">
          <TrustCartLogo size={32} />
        </Link>

        <GlobalSearchBar />

        <nav className="hidden lg:flex items-center gap-1 text-xs font-medium text-neutral-600">
          {visibleLinks.map((l) => {
            const active = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`px-3.5 py-1.5 rounded-full transition ${
                  active ? "bg-neutral-200/70 text-neutral-900 font-semibold" : "hover:text-neutral-900"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <>
              <Link
                href="/profile"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 text-xs font-semibold hover:bg-blue-100 transition"
              >
                {user.displayName} · {user.role.toUpperCase()}
              </Link>
              <Link
                href="/cart"
                aria-label="Shopping Cart"
                className="relative h-8 w-8 rounded-full border border-neutral-200 bg-white flex items-center justify-center text-neutral-600 hover:text-blue-600 transition"
              >
                <ShoppingCart size={14} />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </Link>
              <NotificationBell />
              <WalletConnect />
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition"
              >
                <LogOut size={13} /> Logout
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/register"
                className="hidden sm:inline-flex items-center rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition"
              >
                Register
              </Link>
              <Link
                href="/login"
                className="btn btn-primary bg-blue-600 hover:bg-blue-700 !py-2 !px-4 text-xs shadow-sm shadow-blue-600/20"
              >
                Login
              </Link>
            </div>
          )}
        </div>
      </header>

      <nav className="lg:hidden pointer-events-auto mx-auto max-w-7xl mt-2 rounded-full bg-[#f7f8fb]/92 backdrop-blur-md border border-neutral-300/70 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto text-xs font-medium text-neutral-600 shadow-sm">
        {visibleLinks.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`whitespace-nowrap px-3 py-1 rounded-full ${
              pathname === l.href ? "bg-neutral-200/70 text-neutral-900 font-semibold" : "hover:text-neutral-900"
            }`}
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

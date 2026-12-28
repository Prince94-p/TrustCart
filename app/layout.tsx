import type { Metadata } from "next";
import Link from "next/link";
import { Inter } from "next/font/google";
import "./globals.css";
import Providers from "./providers";
import Header from "@/components/Header";
import TestnetBanner from "@/components/TestnetBanner";
import TrustCartLogo from "@/components/TrustCartLogo";
import { Toaster } from "sonner";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "TrustCart | Trust Every Claim. Shop Without Doubt.",
  description:
    "AI & Web3 trusted commerce marketplace powered by W3C Verifiable Credentials, Gemini AI claim checks, and Polygon Amoy escrow.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`scroll-smooth ${inter.variable}`}>
      <body className="min-h-screen flex flex-col bg-[#eef1f5] text-neutral-900 font-sans">
        <Providers>
          <TestnetBanner />
          <Header />
          <main className="flex-1 mx-auto w-full max-w-7xl px-4 pb-16 pt-4">{children}</main>

          <footer className="border-t border-neutral-300/70 bg-[#e4e8ef] py-14 px-4 text-sm text-neutral-600">
            <div className="mx-auto max-w-6xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10">
                <div className="sm:col-span-2 lg:col-span-1">
                  <Link href="/" className="inline-flex items-center">
                    <TrustCartLogo size={30} />
                  </Link>
                  <p className="text-xs font-semibold text-neutral-700 mt-4">
                    Built on trust. Powered by AI and Blockchain.
                  </p>
                  <p className="text-xs leading-relaxed text-neutral-500 mt-2">
                    Trusted commerce using Gemini AI, Polygon Amoy testnet escrow, decentralized identity (did:pkh),
                    and W3C Verifiable Credentials 2.0.
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold tracking-widest uppercase text-neutral-400">TRUSTCART</p>
                  <ul className="mt-4 space-y-2.5 text-xs font-medium text-neutral-600">
                    <li><Link href="/about" className="hover:text-neutral-900">About</Link></li>
                    <li><Link href="/marketplace" className="hover:text-neutral-900">Marketplace</Link></li>
                    <li><Link href="/how-it-works" className="hover:text-neutral-900">How It Works</Link></li>
                  </ul>
                </div>

                <div>
                  <p className="text-[11px] font-semibold tracking-widest uppercase text-neutral-400">FOR BUYERS</p>
                  <ul className="mt-4 space-y-2.5 text-xs font-medium text-neutral-600">
                    <li><Link href="/marketplace" className="hover:text-neutral-900">Browse Products</Link></li>
                    <li><Link href="/buyer/dashboard" className="hover:text-neutral-900">My Orders</Link></li>
                    <li><Link href="/how-it-works#escrow" className="hover:text-neutral-900">Escrow Protection</Link></li>
                  </ul>
                </div>

                <div>
                  <p className="text-[11px] font-semibold tracking-widest uppercase text-neutral-400">FOR SELLERS</p>
                  <ul className="mt-4 space-y-2.5 text-xs font-medium text-neutral-600">
                    <li><Link href="/register/seller" className="hover:text-neutral-900">Become a Seller</Link></li>
                    <li><Link href="/seller/dashboard" className="hover:text-neutral-900">Seller Dashboard</Link></li>
                    <li><Link href="/seller/credentials" className="hover:text-neutral-900">Credential Verification</Link></li>
                  </ul>
                </div>

                <div>
                  <p className="text-[11px] font-semibold tracking-widest uppercase text-neutral-400">SUPPORT</p>
                  <ul className="mt-4 space-y-2.5 text-xs font-medium text-neutral-600">
                    <li><Link href="/faq" className="hover:text-neutral-900">FAQ</Link></li>
                    <li><Link href="/contact" className="hover:text-neutral-900">Contact</Link></li>
                    <li><Link href="/privacy" className="hover:text-neutral-900">Privacy Policy</Link></li>
                    <li><Link href="/terms" className="hover:text-neutral-900">Terms</Link></li>
                  </ul>
                </div>
              </div>

              <div className="mt-12 pt-6 border-t border-neutral-300/70 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-500">
                <p>© 2026 TrustCart · Code Relay 5.0 (IIT Bhubaneswar) · Track 04</p>
                <p>Polygon Amoy Testnet &amp; synthetic demo data only. Never use real funds.</p>
              </div>
            </div>
          </footer>

          <Toaster richColors position="top-right" />
        </Providers>
      </body>
    </html>
  );
}

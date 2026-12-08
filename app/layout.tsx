import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import Providers from "./providers";
import Header from "@/components/Header";
import TestnetBanner from "@/components/TestnetBanner";
import { Toaster } from "sonner";
import { ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "TrustCart | Trust Every Claim. Shop Without Doubt.",
  description:
    "AI & Web3 trusted commerce marketplace powered by W3C Verifiable Credentials, Gemini AI claim checks, and Polygon Amoy escrow.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="min-h-screen flex flex-col bg-[#eef1f5] text-neutral-900">
        <Providers>
          <TestnetBanner />
          <Header />
          <main className="flex-1 mx-auto w-full max-w-7xl px-4 pb-16 pt-4">{children}</main>

          <footer className="border-t border-neutral-300/70 bg-[#e4e8ef] py-14 px-4 text-sm text-neutral-600">
            <div className="mx-auto max-w-6xl">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
                <div>
                  <Link href="/" className="inline-flex items-center gap-2 font-extrabold text-base text-neutral-900">
                    <span className="bg-blue-600 text-white rounded-full p-1.5 flex items-center justify-center shadow-sm shadow-blue-600/25">
                      <ShieldCheck size={16} />
                    </span>
                    <span>
                      TRUST<span className="text-blue-600">CART</span>
                    </span>
                  </Link>
                  <p className="text-xs leading-relaxed text-neutral-500 mt-4">
                    Trusted commerce using AI, Polygon Amoy blockchain, decentralized identity (did:pkh), and W3C
                    Verifiable Credentials 2.0.
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold tracking-widest uppercase text-neutral-400">Platform</p>
                  <ul className="mt-4 space-y-2.5 text-xs font-medium text-neutral-600">
                    <li><Link href="/#showcase" className="hover:text-neutral-900">Product Showcase</Link></li>
                    <li><Link href="/#how-it-works" className="hover:text-neutral-900">How It Works</Link></li>
                    <li><Link href="/#about" className="hover:text-neutral-900">About TrustCart</Link></li>
                  </ul>
                </div>

                <div>
                  <p className="text-[11px] font-semibold tracking-widest uppercase text-neutral-400">Web3 & Trust</p>
                  <ul className="mt-4 space-y-2.5 text-xs font-medium text-neutral-600">
                    <li><span className="text-neutral-500">W3C Verifiable Credentials 2.0</span></li>
                    <li><span className="text-neutral-500">Gemini AI Claim Verification</span></li>
                    <li><span className="text-neutral-500">Polygon Amoy Escrow</span></li>
                  </ul>
                </div>

                <div>
                  <p className="text-[11px] font-semibold tracking-widest uppercase text-neutral-400">Account</p>
                  <ul className="mt-4 space-y-2.5 text-xs font-medium text-neutral-600">
                    <li><Link href="/login" className="hover:text-neutral-900">Login / Register</Link></li>
                    <li><Link href="/login" className="hover:text-neutral-900">Connect Wallet (SIWE)</Link></li>
                  </ul>
                </div>
              </div>

              <div className="mt-12 pt-6 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-400">
                <p>© 2026 TrustCart · Code Relay 5.0 (IIT Bhubaneswar) · Track 04</p>
                <p>Polygon Amoy Testnet & synthetic demo data only. Never use real funds.</p>
              </div>
            </div>
          </footer>

          <Toaster richColors position="top-right" />
        </Providers>
      </body>
    </html>
  );
}

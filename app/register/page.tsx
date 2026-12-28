"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, ShieldCheck, ShoppingBag, Store, Wallet } from "lucide-react";

export default function RegisterChoicePage() {
  return (
    <div className="max-w-4xl mx-auto py-10 space-y-8">
      <div className="text-center max-w-2xl mx-auto">
        <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-blue-700">
          <ShieldCheck size={13} /> Join TrustCart
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900 mt-4">
          Choose your TrustCart account type
        </h1>
        <p className="text-sm sm:text-base text-neutral-600 mt-2">
          Create a verified buyer or seller account, or connect your Polygon Amoy wallet anytime.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <motion.div whileHover={{ y: -3 }} className="card p-7 flex flex-col justify-between border-neutral-200 hover:border-blue-300 transition">
          <div>
            <span className="h-12 w-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <ShoppingBag size={22} />
            </span>
            <p className="text-[11px] font-bold tracking-widest uppercase text-blue-600 mt-5">BUYER ACCOUNT</p>
            <h2 className="text-2xl font-extrabold text-neutral-900 mt-1">
              Discover authentic products and shop with confidence.
            </h2>
            <ul className="mt-4 space-y-2 text-sm text-neutral-600">
              <li>• Inspect W3C Verifiable Credentials before paying</li>
              <li>• Protected by buyer-controlled Polygon Amoy escrow</li>
              <li>• Track shipments, wishlist items, and raise disputes</li>
            </ul>
          </div>
          <Link href="/register/buyer" className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full mt-7">
            Register as Buyer <ArrowRight size={16} />
          </Link>
        </motion.div>

        <motion.div whileHover={{ y: -3 }} className="card p-7 flex flex-col justify-between border-neutral-200 hover:border-emerald-300 transition">
          <div>
            <span className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Store size={22} />
            </span>
            <p className="text-[11px] font-bold tracking-widest uppercase text-emerald-600 mt-5">SELLER ACCOUNT</p>
            <h2 className="text-2xl font-extrabold text-neutral-900 mt-1">
              Showcase verified products and build customer trust.
            </h2>
            <ul className="mt-4 space-y-2 text-sm text-neutral-600">
              <li>• Attach signed W3C Credentials to product claims</li>
              <li>• Run Gemini AI claim audits before publishing</li>
              <li>• Portable did:pkh storefront and order management</li>
            </ul>
          </div>
          <Link href="/register/seller" className="btn btn-primary bg-neutral-900 hover:bg-neutral-800 w-full mt-7">
            Register as Seller <ArrowRight size={16} />
          </Link>
        </motion.div>
      </div>

      <div className="text-center text-sm text-neutral-600 space-y-2">
        <p>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-blue-600 hover:underline">
            Sign in
          </Link>
        </p>
        <p>
          Prefer Web3 sign-in?{" "}
          <Link href="/auth/wallet" className="inline-flex items-center gap-1 font-semibold text-neutral-800 hover:underline">
            <Wallet size={14} /> Connect Wallet (SIWE)
          </Link>
        </p>
      </div>
    </div>
  );
}

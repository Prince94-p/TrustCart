"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { ProductRecord } from "@/lib/types";
import ProductCard from "@/components/ProductCard";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Lock,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Store,
} from "lucide-react";

const showcaseStyles = [
  { bg: "bg-[#dfece4]", accent: "text-emerald-800" },
  { bg: "bg-[#f1e6da]", accent: "text-amber-800" },
  { bg: "bg-[#efe0e7]", accent: "text-rose-800" },
  { bg: "bg-[#e1e8f5]", accent: "text-blue-800" },
];

const faqs = [
  {
    q: "Why does TrustCart need AI, Blockchain, and Decentralized Identity together?",
    a: "Decentralized Identity (did:pkh + W3C VCs) proves who issued a claim without storing personal data. Blockchain provides a tamper-proof revocation registry and buyer-controlled escrow. Gemini AI extracts listing claims and flags mismatches against those credentials.",
  },
  {
    q: "Can AI declare a product organic or authentic by itself?",
    a: "No. AI only extracts claims and compares them against cryptographically signed credentials. Only valid, unexpired, and unrevoked signatures determine verification status.",
  },
  {
    q: "How does Polygon Amoy escrow protect buyers?",
    a: "Funds are locked with a 0.05 POL per-order cap and require explicit buyer wallet confirmation to release upon delivery. If a contract is not deployed, the app uses a clearly labelled simulated escrow mode.",
  },
  {
    q: "Can judges test the platform without MetaMask or testnet POL?",
    a: "Yes. You can browse all listings and inspect credentials without logging in, or use the clearly labelled Demo Mode on /login.",
  },
];

export default function HomePage() {
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    fetch("/api/products")
      .then((r) => r.json())
      .then((d) => setProducts(d.products || []))
      .catch(() => {});
  }, []);

  const showcaseProducts = products.slice(0, 4);
  const featuredProducts = products.slice(4, 8);
  const heroLeft = products[2] || products[0];
  const heroCenter = products[1] || products[0];
  const heroRight = products[3] || products[0];

  const verifiedCount = products.filter((p) => p.trustStatus === "verified").length;
  const totalClaims = products.reduce((acc, p) => acc + p.claims.length, 0);

  return (
    <div className="space-y-20">
      {/* 1. Hero Section */}
      <section className="bg-grid-pattern rounded-3xl pt-10 pb-12 px-4 sm:px-8 border border-neutral-200/70">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="max-w-3xl mx-auto text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-4 py-1.5 text-[11px] font-semibold tracking-widest uppercase text-blue-700 shadow-sm">
            <ShieldCheck size={13} className="text-blue-600" />
            AI × Web3 · Decentralized Identity · Polygon Amoy
          </span>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-neutral-900 mt-6 leading-[1.08]">
            Trust Every Claim.
            <span className="block text-blue-600">Shop Without Doubt.</span>
          </h1>

          <p className="text-neutral-600 text-base sm:text-lg mt-5 max-w-2xl mx-auto leading-relaxed">
            Discover a smarter marketplace where seller identities, product claims and payments are independently
            verifiable.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 mt-7">
            <Link href="/login" className="btn btn-primary bg-blue-600 hover:bg-blue-700 px-7 py-3 shadow-sm shadow-blue-600/20">
              Login / Register to Enter <ArrowRight size={16} />
            </Link>
            <a href="#how-it-works" className="btn btn-secondary px-6 py-3">
              How Verification Works
            </a>
          </div>
        </motion.div>

        {/* 5-Stage Process Strip */}
        <div className="mt-10 max-w-4xl mx-auto grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
          {[
            { step: "01", label: "ISSUE", sub: "Signed W3C VC" },
            { step: "02", label: "LIST", sub: "Attach Proof" },
            { step: "03", label: "AI CHECK", sub: "Gemini Claim Audit" },
            { step: "04", label: "VERIFY & PAY", sub: "Escrow Funded" },
            { step: "05", label: "CONFIRM", sub: "Buyer Releases Funds" },
          ].map((s) => (
            <div key={s.step} className="rounded-2xl bg-white/95 border border-neutral-200/80 px-3 py-3 shadow-sm">
              <p className="font-mono text-[10px] font-bold text-blue-600">{s.step}</p>
              <p className="font-extrabold text-xs text-neutral-900 mt-0.5">{s.label}</p>
              <p className="text-[11px] text-neutral-500 mt-0.5">{s.sub}</p>
            </div>
          ))}
        </div>

        {/* 3 Floating Hero Cards */}
        {heroCenter && (
          <div className="mt-12 max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 items-center gap-6 md:gap-4 px-2">
            {heroLeft && (
              <Link
                href={`/product/${heroLeft.id}`}
                className="hidden md:block bg-white rounded-2xl border border-neutral-200/80 shadow-lg p-3 -rotate-6 hover:rotate-0 transition duration-300"
              >
                <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-neutral-100">
                  <Image src={heroLeft.imageUrl} alt={heroLeft.title} fill unoptimized className="object-cover" />
                </div>
                <div className="pt-3 px-1">
                  <p className="font-bold text-sm text-neutral-900 truncate">{heroLeft.title}</p>
                  <div className="flex justify-between items-center text-xs text-neutral-500 mt-1">
                    <span>{heroLeft.sellerName}</span>
                    <span className="font-semibold text-neutral-900">₹{heroLeft.inrPrice}</span>
                  </div>
                </div>
              </Link>
            )}

            <Link
              href={`/product/${heroCenter.id}`}
              className="block bg-white rounded-3xl border border-neutral-200 shadow-xl p-3.5 hover:-translate-y-1 transition duration-300"
            >
              <div className="relative aspect-[4/4] rounded-2xl overflow-hidden bg-neutral-100">
                <Image src={heroCenter.imageUrl} alt={heroCenter.title} fill unoptimized className="object-cover" />
              </div>
              <div className="pt-3.5 px-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                    {heroCenter.category}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 text-[11px] font-semibold">
                    <CheckCircle2 size={11} /> Verified
                  </span>
                </div>
                <p className="font-bold text-base text-neutral-900 mt-1 truncate">{heroCenter.title}</p>
                <div className="flex justify-between items-center text-sm mt-1">
                  <span className="text-neutral-500">{heroCenter.sellerName}</span>
                  <span className="font-bold text-neutral-900">₹{heroCenter.inrPrice}</span>
                </div>
              </div>
            </Link>

            {heroRight && (
              <Link
                href={`/product/${heroRight.id}`}
                className="hidden md:block bg-white rounded-2xl border border-neutral-200/80 shadow-lg p-3 rotate-6 hover:rotate-0 transition duration-300"
              >
                <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-neutral-100">
                  <Image src={heroRight.imageUrl} alt={heroRight.title} fill unoptimized className="object-cover" />
                </div>
                <div className="pt-3 px-1">
                  <p className="font-bold text-sm text-neutral-900 truncate">{heroRight.title}</p>
                  <div className="flex justify-between items-center text-xs text-neutral-500 mt-1">
                    <span>{heroRight.sellerName}</span>
                    <span className="font-semibold text-neutral-900">₹{heroRight.inrPrice.toLocaleString("en-IN")}</span>
                  </div>
                </div>
              </Link>
            )}
          </div>
        )}
      </section>

      {/* 2. The Showcase (Kept Intact) */}
      {showcaseProducts.length > 0 && (
        <section id="showcase" className="max-w-6xl mx-auto">
          <p className="text-[11px] font-semibold tracking-widest uppercase text-neutral-400">The Showcase</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900 mt-2">
            Four artifacts. Four kinds of proof.
          </h2>

          <div className="space-y-8 mt-8">
            {showcaseProducts.map((p, idx) => {
              const style = showcaseStyles[idx % showcaseStyles.length];
              const imageLeft = idx % 2 === 1;
              return (
                <div
                  key={p.id}
                  className={`${style.bg} rounded-[28px] p-6 sm:p-10 grid md:grid-cols-2 gap-8 items-center`}
                >
                  <div className={imageLeft ? "md:order-2" : ""}>
                    <div className="flex items-center justify-between text-xs mb-6">
                      <span className="rounded-full bg-white/80 px-3 py-1 font-semibold uppercase tracking-wider text-neutral-700">
                        {p.category}
                      </span>
                      <span className="font-mono text-neutral-400">
                        0{idx + 1} / 0{showcaseProducts.length}
                      </span>
                    </div>

                    <h3 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-neutral-900">{p.title}</h3>
                    <p className="text-neutral-600 mt-4 leading-relaxed max-w-md">{p.description}</p>

                    <div className="mt-6 flex items-baseline gap-2">
                      <span className="text-2xl sm:text-3xl font-extrabold text-neutral-900">
                        ₹{p.inrPrice.toLocaleString("en-IN")}
                      </span>
                      <span className="text-xs text-neutral-500">incl. of all taxes · {p.pricePol.toFixed(3)} POL</span>
                    </div>

                    <div className="mt-7 flex flex-wrap items-center gap-3">
                      <Link href={`/product/${p.id}`} className="btn btn-primary">
                        View product <ArrowUpRight size={15} />
                      </Link>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 border border-neutral-200/70 px-3.5 py-2 text-xs font-semibold text-neutral-800">
                        <CheckCircle2 size={13} className={style.accent} />
                        {p.trustStatus} · {p.sellerName}
                      </span>
                    </div>
                  </div>

                  <div className={`relative aspect-[4/3] rounded-2xl overflow-hidden bg-white shadow-sm ${imageLeft ? "md:order-1" : ""}`}>
                    <Image src={p.imageUrl} alt={p.title} fill unoptimized className="object-cover" />
                    <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-white/95 backdrop-blur px-4 py-3 flex items-center justify-between shadow-sm">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Certificate</p>
                        <p className="font-mono text-xs font-bold text-neutral-800">
                          {p.credentials[0]?.id || "NO-CREDENTIAL"}
                        </p>
                      </div>
                      <span className={`text-xs font-semibold capitalize ${style.accent}`}>{p.trustStatus}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Featured Products */}
      <section className="max-w-6xl mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Featured Products</p>
            <h2 className="text-3xl font-extrabold tracking-tight text-neutral-900 mt-1">
              Inspect live verification states.
            </h2>
          </div>
          <Link href="/login" className="btn btn-secondary">
            Sign in to Explore <ArrowRight size={15} />
          </Link>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-6">
          {featuredProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* 4. Verified Sellers + AI & Blockchain Escrow Explanations */}
      <section id="about" className="max-w-6xl mx-auto grid lg:grid-cols-3 gap-6">
        <div className="card p-6">
          <span className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Store size={20} />
          </span>
          <h3 className="font-bold text-lg text-neutral-900 mt-4">Verified Sellers (did:pkh)</h3>
          <p className="text-sm text-neutral-500 mt-2 leading-relaxed">
            Independent sellers like Dharti Farms, Meera Handlooms, and Mitti Studio hold portable W3C Seller
            Credentials linked to their wallet DID—no platform lock-in.
          </p>
        </div>

        <div className="card p-6">
          <span className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Sparkles size={20} />
          </span>
          <h3 className="font-bold text-lg text-neutral-900 mt-4">Gemini AI Claim Verification</h3>
          <p className="text-sm text-neutral-500 mt-2 leading-relaxed">
            Gemini extracts individual product claims and compares them against cryptographically verified credentials,
            flagging unverified or mismatched claims clearly.
          </p>
        </div>

        <div className="card p-6">
          <span className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Lock size={20} />
          </span>
          <h3 className="font-bold text-lg text-neutral-900 mt-4">Polygon Amoy Escrow</h3>
          <p className="text-sm text-neutral-500 mt-2 leading-relaxed">
            Payments are held in smart contract escrow (0.05 POL demo cap) and released only when the buyer confirms
            delivery in their wallet.
          </p>
        </div>
      </section>

      {/* 5. How TrustCart Works + Dual Buyer/Seller Architecture Flow */}
      <section id="how-it-works" className="max-w-6xl mx-auto">
        <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">How TrustCart Works</p>
        <h2 className="text-3xl font-extrabold tracking-tight text-neutral-900 mt-2">
          End-to-End Buyer &amp; Seller Flow
        </h2>

        <div className="card p-6 sm:p-8 mt-6 space-y-6">
          <div className="flex flex-col items-center text-center">
            <span className="rounded-full bg-blue-600 text-white px-5 py-2 text-xs font-extrabold tracking-wider uppercase shadow-sm">
              TrustCart · Connect Wallet / Login (SIWE)
            </span>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-blue-700 mb-3">Buyer Journey</p>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-neutral-800">
                {["Marketplace", "View Product", "Check Proof", "AI Analysis", "Purchase"].map((step, i, arr) => (
                  <span key={step} className="inline-flex items-center gap-2">
                    <span className="rounded-xl bg-white border border-neutral-200 px-3 py-1.5">{step}</span>
                    {i < arr.length - 1 && <span className="text-blue-500">→</span>}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 mb-3">Seller Journey</p>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-neutral-800">
                {["Dashboard", "Add Product", "Attach VCs", "AI Analysis", "Publish Listing", "Credential Registry"].map((step, i, arr) => (
                  <span key={step} className="inline-flex items-center gap-2">
                    <span className="rounded-xl bg-white border border-neutral-200 px-3 py-1.5">{step}</span>
                    {i < arr.length - 1 && <span className="text-emerald-600">→</span>}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-xs font-bold text-neutral-900">
            {["Smart Contract", "Escrow (0.05 POL Cap)", "Buyer Confirms Delivery", "Release Payment"].map((step, i, arr) => (
              <span key={step} className="inline-flex items-center gap-2">
                <span className="rounded-full bg-neutral-900 text-white px-4 py-2">{step}</span>
                {i < arr.length - 1 && <span className="text-neutral-400">→</span>}
              </span>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-7">
          {[
            {
              icon: ShieldCheck,
              step: "01",
              title: "Issuer signs VCs",
              desc: "Authorized issuers sign W3C Verifiable Credentials 2.0 (ES256 JWT-VC) for sellers and products.",
            },
            {
              icon: ScanSearch,
              step: "02",
              title: "AI checks claims",
              desc: "Gemini compares listing descriptions and claims against attached VCs to catch exaggerations.",
            },
            {
              icon: Lock,
              step: "03",
              title: "Buyer funds escrow",
              desc: "Escrow locks testnet POL with explicit buyer wallet confirmation and per-order spending limits.",
            },
            {
              icon: CheckCircle2,
              step: "04",
              title: "Confirm & revoke",
              desc: "Buyers release funds on delivery; issuers can revoke credentials anytime to block unsafe listings.",
            },
          ].map((item) => (
            <div key={item.step} className="card p-5 hover:border-blue-200 transition">
              <div className="flex items-center justify-between">
                <span className="h-9 w-9 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-sm shadow-blue-600/20">
                  <item.icon size={16} />
                </span>
                <span className="font-mono text-xs text-neutral-400">{item.step}</span>
              </div>
              <h3 className="font-bold text-neutral-900 mt-4">{item.title}</h3>
              <p className="text-sm text-neutral-500 mt-1.5 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Live Demo Statistics + Demo Testimonials */}
      <section className="max-w-6xl mx-auto grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 card p-6 bg-slate-900 text-white border-slate-800">
          <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-400">
            Prototype Metrics (Live SQLite)
          </p>
          <div className="grid grid-cols-2 gap-4 mt-5">
            <div>
              <p className="text-3xl font-extrabold">{products.length}</p>
              <p className="text-xs text-slate-400 mt-1">Demo listings</p>
            </div>
            <div>
              <p className="text-3xl font-extrabold text-emerald-400">{verifiedCount}</p>
              <p className="text-xs text-slate-400 mt-1">Fully verified products</p>
            </div>
            <div>
              <p className="text-3xl font-extrabold text-blue-400">{totalClaims}</p>
              <p className="text-xs text-slate-400 mt-1">Audited product claims</p>
            </div>
            <div>
              <p className="text-3xl font-extrabold">0.05 POL</p>
              <p className="text-xs text-slate-400 mt-1">Per-order safety cap</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
          {[
            {
              quote:
                "Instead of relying on screenshots, buyers can verify our Handloom Mark credential directly before paying.",
              author: "Meera Handlooms · Demo Seller",
            },
            {
              quote:
                "Seeing 'Locally Produced' flagged as Unverified while '100% Organic' is Verified gave me real clarity.",
              author: "Ananya Sharma · Demo Buyer",
            },
          ].map((t) => (
            <div key={t.author} className="card p-6 flex flex-col justify-between">
              <p className="text-sm text-neutral-700 leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
              <p className="text-xs font-semibold text-blue-700 mt-4">{t.author}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 7. FAQ */}
      <section className="max-w-4xl mx-auto">
        <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600 text-center">FAQ</p>
        <h2 className="text-3xl font-extrabold tracking-tight text-neutral-900 mt-2 text-center">
          Frequently asked questions
        </h2>
        <div className="mt-6 space-y-3">
          {faqs.map((f, idx) => {
            const open = openFaq === idx;
            return (
              <div key={f.q} className="card overflow-hidden">
                <button
                  onClick={() => setOpenFaq(open ? null : idx)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-semibold text-sm text-neutral-900"
                >
                  {f.q}
                  <ChevronDown size={16} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
                </button>
                {open && <p className="px-6 pb-4 text-sm text-neutral-600 leading-relaxed">{f.a}</p>}
              </div>
            );
          })}
        </div>
      </section>

      {/* 8. Dark CTA Banner */}
      <section className="max-w-6xl mx-auto">
        <div className="rounded-[32px] bg-[#141414] text-white px-6 py-16 sm:py-20 text-center shadow-xl">
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-blue-400">Start Browsing</p>
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight mt-4 max-w-2xl mx-auto leading-[1.1]">
            Every listing shows its evidence before you pay.
          </h2>
          <p className="text-neutral-400 text-sm sm:text-base mt-4 max-w-lg mx-auto">
            Browse without an account. Certificates can be checked by anyone, buyer or not.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-full bg-white text-neutral-900 font-semibold text-sm px-7 py-3 hover:bg-neutral-100 transition"
            >
              Login or Register <ArrowRight size={15} />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 rounded-full border border-neutral-700 text-white font-semibold text-sm px-6 py-3 hover:bg-neutral-800 transition"
            >
              How verification works
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

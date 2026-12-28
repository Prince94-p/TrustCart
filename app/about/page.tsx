import Link from "next/link";
import { ArrowRight, Lock, ShieldCheck, Sparkles, Store } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto py-6 space-y-12">
      <section className="bg-grid-pattern rounded-3xl p-8 sm:p-12 border border-neutral-200/80">
        <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/90 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-blue-700">
          <ShieldCheck size={13} /> About TrustCart
        </span>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-neutral-900 mt-4 leading-tight">
          Built on trust. Powered by AI and Blockchain.
        </h1>
        <p className="text-neutral-600 text-base sm:text-lg mt-4 max-w-2xl leading-relaxed">
          TrustCart is an AI + Web3 commerce marketplace built for Code Relay 5.0 (IIT Bhubaneswar, Track 04). Our
          mission is to replace unverifiable marketing claims with cryptographic proof, transparent AI auditing, and
          buyer-controlled escrow.
        </p>
        <div className="flex flex-wrap gap-3 mt-7">
          <Link href="/marketplace" className="btn btn-primary bg-blue-600 hover:bg-blue-700">
            Explore Marketplace <ArrowRight size={16} />
          </Link>
          <Link href="/how-it-works" className="btn btn-secondary">
            How Verification Works
          </Link>
        </div>
      </section>

      <section className="grid md:grid-cols-3 gap-6">
        <div className="card p-6">
          <span className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Store size={20} />
          </span>
          <h2 className="font-bold text-lg text-neutral-900 mt-4">Portable Seller Identity</h2>
          <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
            Sellers authenticate with decentralized identifiers (did:pkh) and hold W3C Verifiable Credentials 2.0 issued
            by independent authorities—eliminating platform lock-in.
          </p>
        </div>

        <div className="card p-6">
          <span className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Sparkles size={20} />
          </span>
          <h2 className="font-bold text-lg text-neutral-900 mt-4">Assistive AI Claim Audit</h2>
          <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
            Google Gemini extracts individual product claims and compares them against attached credentials, flagging
            unsupported or mismatched claims without overriding cryptographic truth.
          </p>
        </div>

        <div className="card p-6">
          <span className="h-10 w-10 rounded-xl bg-slate-100 text-slate-900 flex items-center justify-center">
            <Lock size={20} />
          </span>
          <h2 className="font-bold text-lg text-neutral-900 mt-4">Polygon Amoy Escrow</h2>
          <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
            Escrow contracts lock funds with a 0.05 POL testnet safety cap and require explicit buyer confirmation to
            release payment upon delivery.
          </p>
        </div>
      </section>
    </div>
  );
}

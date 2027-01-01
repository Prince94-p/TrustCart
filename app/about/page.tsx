import Link from "next/link";
import { ArrowRight, CheckCircle2, Lock, ShieldCheck, Sparkles, Store, Users } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto py-8 space-y-12">
      <section className="bg-grid-pattern rounded-3xl p-8 sm:p-12 border border-neutral-200/80">
        <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/90 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-blue-700">
          <ShieldCheck size={13} /> About TrustCart
        </span>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-neutral-900 mt-4 leading-tight">
          Built on trust. Powered by AI and Blockchain.
        </h1>
        <p className="text-neutral-600 text-base sm:text-lg mt-4 max-w-2xl leading-relaxed">
          TrustCart is a trust-first e-commerce marketplace engineered for Code Relay 5.0 (IIT Bhubaneswar, Track 04).
          We replace unverifiable marketing claims with cryptographic W3C Verifiable Credentials, transparent Gemini AI
          auditing, and buyer-controlled smart contract escrow.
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
            Sellers authenticate with decentralized identifiers (<code>did:pkh</code>) and hold W3C Verifiable
            Credentials 2.0 signed by independent authorities—no platform lock-in.
          </p>
        </div>

        <div className="card p-6">
          <span className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Sparkles size={20} />
          </span>
          <h2 className="font-bold text-lg text-neutral-900 mt-4">Assistive AI Claim Audit</h2>
          <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
            Google Gemini extracts product claims and cross-checks them against attached credentials, flagging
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

      <section className="card p-7 sm:p-9 space-y-6">
        <div className="flex items-center gap-2.5">
          <Users size={20} className="text-blue-600" />
          <h2 className="text-2xl font-extrabold text-neutral-900">Who TrustCart Protects</h2>
        </div>

        <div className="grid sm:grid-cols-3 gap-5 text-sm">
          <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-2">
            <p className="font-bold text-neutral-900 flex items-center gap-1.5">
              <CheckCircle2 size={15} className="text-emerald-600" /> For Buyers
            </p>
            <p className="text-neutral-600 text-xs leading-relaxed">
              Verify every organic, handloom, or safety claim cryptographically before paying, and keep funds locked in
              escrow until delivery is confirmed.
            </p>
          </div>
          <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-2">
            <p className="font-bold text-neutral-900 flex items-center gap-1.5">
              <CheckCircle2 size={15} className="text-blue-600" /> For Sellers
            </p>
            <p className="text-neutral-600 text-xs leading-relaxed">
              Stand out from counterfeit competitors with verifiable W3C credentials, AI-checked listings, and a public
              verified storefront.
            </p>
          </div>
          <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-2">
            <p className="font-bold text-neutral-900 flex items-center gap-1.5">
              <CheckCircle2 size={15} className="text-neutral-800" /> For Regulators &amp; Issuers
            </p>
            <p className="text-neutral-600 text-xs leading-relaxed">
              Zero personal data is stored on-chain (DPDP Act compliant), while issuers can revoke compromised
              credentials in real time.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

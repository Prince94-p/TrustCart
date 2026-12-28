import Link from "next/link";
import { ArrowRight, CheckCircle2, Lock, ScanSearch, ShieldCheck } from "lucide-react";

const steps = [
  {
    step: "01",
    icon: ShieldCheck,
    title: "Authorized Issuers Sign W3C Credentials",
    desc: "Certifying bodies issue ES256-signed W3C Verifiable Credentials (SellerCredential or ProductCredential) bound to the seller's did:pkh wallet identity. Credential hashes are anchored in CredentialRegistry.sol.",
  },
  {
    step: "02",
    icon: ScanSearch,
    title: "Gemini AI Extracts & Audits Product Claims",
    desc: "When a seller creates a listing, Gemini AI extracts claims (e.g., 100% Organic, Handloom, FSSAI Registered) and checks whether they match attached, unexpired, unrevoked credentials.",
  },
  {
    step: "03",
    icon: CheckCircle2,
    title: "Buyers Inspect Proof Before Paying",
    desc: "Anyone can inspect a product's claim-by-claim status, verify ES256 signatures, inspect the raw VC JSON, and check on-chain revocation status before checkout.",
  },
  {
    step: "04",
    icon: Lock,
    title: "Buyer-Controlled Escrow Protection",
    desc: "At checkout, funds are locked in TrustCartEscrow.sol on Polygon Amoy (0.05 POL safety cap) or in clearly labelled Demo Escrow mode. Funds release only when the buyer confirms delivery.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="max-w-5xl mx-auto py-6 space-y-12">
      <section className="text-center max-w-3xl mx-auto">
        <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Platform Architecture</p>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-neutral-900 mt-2">
          How TrustCart Works
        </h1>
        <p className="text-neutral-600 text-base sm:text-lg mt-4 leading-relaxed">
          Every listing combines cryptographic credentials, AI claim extraction, and smart-contract escrow so buyers
          never have to guess what is real.
        </p>
      </section>

      <section className="grid md:grid-cols-2 gap-6">
        {steps.map((s) => (
          <div key={s.step} className="card p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <span className="h-10 w-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm shadow-blue-600/20">
                <s.icon size={18} />
              </span>
              <span className="font-mono text-xs font-bold text-neutral-400">STEP {s.step}</span>
            </div>
            <h2 className="text-lg font-bold text-neutral-900 mt-4">{s.title}</h2>
            <p className="text-sm text-neutral-600 mt-2 leading-relaxed">{s.desc}</p>
          </div>
        ))}
      </section>

      <section id="escrow" className="card p-7 sm:p-9 bg-gradient-to-br from-white to-blue-50/50 border-blue-200/80">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <span className="text-[11px] font-bold uppercase tracking-widest text-blue-600">
              Escrow Protection (Polygon Amoy Testnet)
            </span>
            <h2 className="text-2xl font-extrabold text-neutral-900 mt-1">
              Funds stay locked until you confirm delivery.
            </h2>
            <p className="text-sm text-neutral-600 mt-2 leading-relaxed">
              Sellers cannot unilaterally withdraw escrow funds. Once your order arrives, you explicitly confirm delivery
              to release payment—or raise a dispute if the product is damaged, counterfeit, or not received.
            </p>
          </div>
          <Link href="/marketplace" className="btn btn-primary bg-blue-600 hover:bg-blue-700 shrink-0">
            Browse Verified Products <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
}

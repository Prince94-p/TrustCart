import Link from "next/link";
import { AlertTriangle, Scale, ShieldCheck } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto py-8 space-y-8">
      <div className="space-y-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-blue-700">
          <Scale size={13} /> Terms of Service
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900">
          Terms and Conditions
        </h1>
        <p className="text-xs text-neutral-500">
          Effective Date: December 2026 · Governed by the Information Technology Act, 2000, IT (Intermediary Guidelines)
          Rules, 2021 &amp; Consumer Protection (E-Commerce) Rules, 2020
        </p>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 flex items-start gap-3 text-xs text-amber-900">
        <AlertTriangle size={18} className="shrink-0 mt-0.5 text-amber-700" />
        <div>
          <p className="font-bold">Testnet &amp; Demonstration Disclosure</p>
          <p className="mt-0.5">
            TrustCart operates on the <strong>Polygon Amoy Testnet (Chain ID 80002)</strong> with a strict{" "}
            <strong>0.05 POL per-order cap</strong> and synthetic demo data. Do not send real mainnet funds or treat
            demo credentials as legally binding government certifications.
          </p>
        </div>
      </div>

      <div className="card p-6 sm:p-8 space-y-6 text-sm text-neutral-700 leading-relaxed">
        <section>
          <h2 className="font-bold text-base text-neutral-900">1. Role as an E-Commerce Marketplace Intermediary</h2>
          <p className="mt-1.5">
            TrustCart acts as a technology marketplace intermediary under Section 79 of the{" "}
            <strong>Information Technology Act, 2000</strong> and complies with due-diligence obligations under the{" "}
            <strong>IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021</strong> and the{" "}
            <strong>Consumer Protection (E-Commerce) Rules, 2020</strong>. TrustCart connects independent sellers with
            buyers and provides cryptographic credential verification and escrow tooling, without taking ownership of
            seller inventory.
          </p>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">2. Account Eligibility &amp; Security</h2>
          <ul className="mt-2 list-disc pl-5 space-y-1.5">
            <li>You must be legally competent to contract under the Indian Contract Act, 1872 (18+ years of age).</li>
            <li>You are responsible for maintaining the confidentiality of your login password and connected Web3 wallet.</li>
            <li>TrustCart reserves the right to suspend or terminate accounts that submit forged claims, engage in wash trading, or violate applicable laws.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">3. Seller Obligations &amp; Truthful Claims</h2>
          <p className="mt-1.5">
            Under the Consumer Protection (E-Commerce) Rules, 2020, sellers must:
          </p>
          <ul className="mt-2 list-disc pl-5 space-y-1.5">
            <li>Provide accurate business identity, location, pricing (inclusive of applicable taxes), and stock availability.</li>
            <li>Only make product claims (e.g., Organic, Handloom, FSSAI Registered) that are truthful and backed by valid, unexpired, unrevoked W3C Verifiable Credentials.</li>
            <li>Never manipulate reviews, ratings, or credential metadata.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">4. AI Auditing &amp; Cryptographic Verification</h2>
          <p className="mt-1.5">
            Google Gemini AI provides <strong>assistive claim extraction and mismatch analysis</strong> only. AI output
            never constitutes legal certification or authoritative approval. Final verification status (
            <code>verified</code>, <code>partial</code>, <code>unverified</code>, <code>expired</code>, or{" "}
            <code>revoked</code>) is determined strictly by ES256 cryptographic signature validation, authorized issuer
            status, expiration timestamps, and on-chain/off-chain revocation checks.
          </p>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">5. Escrow, Delivery Confirmation &amp; Disputes</h2>
          <ul className="mt-2 list-disc pl-5 space-y-1.5">
            <li>
              <strong>Buyer-Controlled Release:</strong> Escrow funds remain locked until the buyer explicitly confirms
              delivery. Sellers cannot unilaterally release escrow funds.
            </li>
            <li>
              <strong>Simulated vs. On-Chain Modes:</strong> Simulated Demo Escrow creates synthetic test orders without
              real blockchain transfers and is clearly labelled throughout the UI.
            </li>
            <li>
              <strong>Dispute Resolution:</strong> Buyers may raise disputes for non-delivery, damaged, counterfeit, or
              misleading goods. Disputes are reviewed manually by authorized administrators—never automatically resolved
              by AI.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">6. Prohibited Content &amp; Conduct (IT Rules, 2021)</h2>
          <p className="mt-1.5">
            Users must not upload, list, or transmit any content that is counterfeit, illegal, defamatory, infringes
            intellectual property, introduces malware, or impersonates a certifying authority or government body.
          </p>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">7. Governing Law &amp; Grievance Redressal</h2>
          <p className="mt-1.5">
            These Terms are governed by the laws of <strong>India</strong>. For consumer complaints, takedown requests,
            or legal notices, contact our Grievance Officer at <code>support@trustcart.demo</code> or via{" "}
            <Link href="/contact" className="text-blue-600 underline">Contact Support</Link>.
          </p>
        </section>

        <div className="pt-4 border-t border-neutral-200 flex items-center gap-2 text-xs text-neutral-500">
          <ShieldCheck size={15} className="text-emerald-600 shrink-0" />
          <span>
            Please also review our{" "}
            <Link href="/privacy" className="text-blue-600 font-semibold underline">Privacy Policy</Link>.
          </span>
        </div>
      </div>
    </div>
  );
}

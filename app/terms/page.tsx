import Link from "next/link";
import { AlertTriangle, Scale, ShieldAlert, ShieldCheck, ShoppingBag, Store } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto py-8 space-y-8">
      <div className="space-y-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-blue-700">
          <Scale size={13} /> Terms of Use
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900">
          Terms of Use &amp; Acceptable Conduct
        </h1>
        <p className="text-xs text-neutral-500">
          Effective Date: January 2027 · Governed by the Information Technology Act, 2000, IT (Intermediary Guidelines)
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

      <div className="card p-6 sm:p-8 space-y-7 text-sm text-neutral-700 leading-relaxed">
        <section>
          <h2 className="font-bold text-base text-neutral-900">1. Platform Role &amp; Legal Intermediary Status</h2>
          <p className="mt-1.5">
            TrustCart operates as an e-commerce marketplace intermediary under Section 79 of the{" "}
            <strong>Information Technology Act, 2000</strong> and complies with the{" "}
            <strong>IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021</strong> and{" "}
            <strong>Consumer Protection (E-Commerce) Rules, 2020</strong>. By accessing or using TrustCart as a Buyer,
            Seller, Issuer, or Visitor, you agree to these Terms of Use.
          </p>
        </section>

        <section className="rounded-2xl border border-blue-200/80 bg-blue-50/30 p-5 space-y-2">
          <h2 className="font-bold text-base text-neutral-900 flex items-center gap-2">
            <ShoppingBag size={17} className="text-blue-600" /> 2. Terms for Buyers
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
            <li>You must be 18+ and legally competent to contract under the Indian Contract Act, 1872.</li>
            <li>Review product claims, W3C Verifiable Credentials, and AI audit summaries before funding escrow.</li>
            <li>Confirm delivery honestly once you receive your order; only confirmed buyer actions release escrow funds.</li>
            <li>Raise disputes only for genuine issues (non-delivery, damaged, counterfeit, or misleading goods). False or abusive chargebacks/disputes may result in account suspension.</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-emerald-200/80 bg-emerald-50/30 p-5 space-y-2">
          <h2 className="font-bold text-base text-neutral-900 flex items-center gap-2">
            <Store size={17} className="text-emerald-600" /> 3. Terms for Sellers &amp; Credential Holders
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
            <li>Under the Consumer Protection (E-Commerce) Rules, 2020, sellers must provide accurate business identity, pricing (inclusive of taxes), stock levels, and shipping details.</li>
            <li>Never make false, exaggerated, or unsubstantiated product claims, and never attach forged or expired credentials.</li>
            <li>Sellers must never manipulate ratings/reviews, engage in wash trading, or attempt to bypass buyer-controlled escrow release.</li>
            <li>Revoked credentials immediately block affected listings from displaying as verified.</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-red-200 bg-red-50/40 p-5 space-y-2">
          <h2 className="font-bold text-base text-red-900 flex items-center gap-2">
            <ShieldAlert size={17} className="text-red-600" /> 4. Zero-Tolerance Policy for Cyber Attackers &amp; Malicious Actors
          </h2>
          <p className="text-xs sm:text-sm text-red-950/90">
            Any unauthorized attempt to probe, attack, exploit, or disrupt TrustCart, its smart contracts, APIs, or
            users is strictly prohibited and constitutes a punishable cyber offense under{" "}
            <strong>Sections 43, 66, 66C, 66D, and 66F of the Information Technology Act, 2000</strong>:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-red-950/90">
            <li><strong>Prohibited Attacks:</strong> SQL injection, XSS, CSRF, SSRF, DDoS/flooding, brute-force or credential stuffing, session hijacking, rate-limit evasion, and automated scraping.</li>
            <li><strong>Web3 &amp; Credential Abuse:</strong> Replaying or spoofing transaction hashes, smart contract reentrancy/exploit attempts, forging W3C Verifiable Credentials, or impersonating authorized issuers.</li>
            <li><strong>Enforcement:</strong> Immediate IP/account blocking, forensic log preservation, revocation of credentials, and mandatory reporting to <strong>CERT-In</strong> and Indian Cyber Crime authorities (<code>cybercrime.gov.in</code>).</li>
          </ul>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">5. AI Verification Disclaimer</h2>
          <p className="mt-1.5">
            Google Gemini AI provides <strong>assistive claim extraction and mismatch detection</strong> only. Final
            trust status is determined solely by ES256 cryptographic signature validation, authorized issuer status,
            expiration checks, and revocation status.
          </p>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">6. Governing Law &amp; Grievance Officer</h2>
          <p className="mt-1.5">
            These Terms of Use are governed by the laws of <strong>India</strong>. For consumer complaints, security
            disclosures, or takedown notices under IT Rules, 2021, contact our Grievance Officer at{" "}
            <code>support@trustcart.demo</code> or via{" "}
            <Link href="/contact" className="text-blue-600 underline">Contact Support</Link>.
          </p>
        </section>

        <div className="pt-4 border-t border-neutral-200 flex items-center gap-2 text-xs text-neutral-500">
          <ShieldCheck size={15} className="text-emerald-600 shrink-0" />
          <span>
            Also review our{" "}
            <Link href="/privacy" className="text-blue-600 font-semibold underline">Privacy Policy</Link> and{" "}
            <Link href="/about" className="text-blue-600 font-semibold underline">About TrustCart</Link>.
          </span>
        </div>
      </div>
    </div>
  );
}

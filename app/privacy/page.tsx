import Link from "next/link";
import { ShieldCheck, Lock, FileText, UserCheck } from "lucide-react";

export default function PrivacyPage() {
  return (
    <div className="max-w-4xl mx-auto py-8 space-y-8">
      <div className="space-y-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-blue-700">
          <ShieldCheck size={13} /> Legal &amp; Data Protection
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900">
          Privacy Policy
        </h1>
        <p className="text-xs text-neutral-500">
          Effective Date: December 2026 · Aligned with India&apos;s Digital Personal Data Protection (DPDP) Act, 2023,
          Information Technology Act, 2000 &amp; IT Rules, 2021
        </p>
      </div>

      {/* Highlights Strip */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="card p-4 flex items-start gap-3">
          <Lock size={18} className="text-blue-600 shrink-0 mt-0.5" />
          <div className="text-xs">
            <p className="font-bold text-neutral-900">Zero On-Chain PII</p>
            <p className="text-neutral-500 mt-0.5">No names, emails, or addresses are ever written to the blockchain.</p>
          </div>
        </div>
        <div className="card p-4 flex items-start gap-3">
          <UserCheck size={18} className="text-emerald-600 shrink-0 mt-0.5" />
          <div className="text-xs">
            <p className="font-bold text-neutral-900">DPDP Principal Rights</p>
            <p className="text-neutral-500 mt-0.5">Access, correct, withdraw consent, or request erasure anytime.</p>
          </div>
        </div>
        <div className="card p-4 flex items-start gap-3">
          <FileText size={18} className="text-neutral-700 shrink-0 mt-0.5" />
          <div className="text-xs">
            <p className="font-bold text-neutral-900">Purpose Limitation</p>
            <p className="text-neutral-500 mt-0.5">Data is collected strictly for verification, orders, and escrow.</p>
          </div>
        </div>
      </div>

      <div className="card p-6 sm:p-8 space-y-6 text-sm text-neutral-700 leading-relaxed">
        <section>
          <h2 className="font-bold text-base text-neutral-900">1. Scope &amp; Regulatory Alignment</h2>
          <p className="mt-1.5">
            This Privacy Policy governs how <strong>TrustCart</strong> (&ldquo;Platform&rdquo;, &ldquo;we&rdquo;,
            &ldquo;our&rdquo;) collects, processes, stores, and protects personal data in accordance with the{" "}
            <strong>Digital Personal Data Protection Act, 2023 (DPDP Act)</strong>, the{" "}
            <strong>Information Technology Act, 2000</strong>, and the{" "}
            <strong>Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011</strong>.
            TrustCart currently operates as a Code Relay 5.0 prototype on the Polygon Amoy Testnet with synthetic demo
            capabilities.
          </p>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">2. Personal Data We Collect &amp; Purpose Limitation</h2>
          <ul className="mt-2 list-disc pl-5 space-y-1.5">
            <li>
              <strong>Buyer Account &amp; Order Data:</strong> Full name, email address, mobile number, and shipping
              address (city, state, pincode, country) collected solely to create your account, fulfill orders, and
              process escrow deliveries or disputes.
            </li>
            <li>
              <strong>Seller &amp; Business Compliance Data:</strong> Owner name, business/shop name, business category,
              business address, optional GSTIN, and optional business registration references collected to display
              verified storefront details under the Consumer Protection (E-Commerce) Rules, 2020.
            </li>
            <li>
              <strong>Decentralized Identity &amp; Wallet Data:</strong> Public wallet addresses (<code>did:pkh</code>)
              and Sign-In With Ethereum (SIWE) nonces/signatures. <strong>TrustCart never requests, collects, or stores
              wallet private keys or seed phrases.</strong>
            </li>
            <li>
              <strong>Technical &amp; Security Logs:</strong> HTTP-only session cookies, rate-limiting IP buckets, and
              administrative audit logs to prevent fraud, unauthorized access, and abuse.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">3. Zero Personal Data On-Chain (Blockchain Privacy)</h2>
          <p className="mt-1.5">
            Public blockchains are immutable and cannot easily delete data. To remain compliant with the DPDP Act&apos;s
            right to erasure, TrustCart <strong>never writes personal names, emails, phone numbers, physical addresses,
            or raw credential documents</strong> to Polygon Amoy. Only cryptographic credential hashes, expiry
            timestamps, revocation flags, and public wallet addresses are recorded on-chain.
          </p>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">4. AI Claim Auditing (Google Gemini)</h2>
          <p className="mt-1.5">
            When sellers submit product descriptions and claims for AI verification, only the product listing text and
            credential claim metadata are sent to the Google Gemini API server-side. Personal buyer data is never
            shared with AI models for claim auditing.
          </p>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">5. Security Safeguards &amp; Data Retention</h2>
          <ul className="mt-2 list-disc pl-5 space-y-1.5">
            <li>Passwords are hashed using per-user random 16-byte salts with <code>scrypt</code> and verified with timing-safe comparisons.</li>
            <li>Authentication tokens are stored in <code>HttpOnly</code>, <code>SameSite=Lax</code> cookies.</li>
            <li>Ephemeral Demo accounts and demo orders are tagged and automatically purged upon session cleanup.</li>
            <li>Real account data is retained only as long as your account is active or as required by applicable law.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">6. Your Rights as a Data Principal (DPDP Act, 2023)</h2>
          <p className="mt-1.5">Subject to applicable law, you have the right to:</p>
          <ul className="mt-2 list-disc pl-5 space-y-1">
            <li>Obtain a summary of personal data being processed and the processing activities.</li>
            <li>Request correction, completion, or updating of inaccurate or misleading personal data via <Link href="/profile" className="text-blue-600 underline">Profile &amp; Settings</Link>.</li>
            <li>Withdraw consent or request erasure of your personal data (disassociating off-chain PII while preserving anonymized ledger integrity).</li>
            <li>Nominate an individual to exercise your rights in the event of death or incapacity.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">7. Grievance Officer &amp; Contact</h2>
          <p className="mt-1.5">
            In accordance with the IT Rules, 2021 and DPDP Act, 2023, any privacy grievance or data request may be
            directed to our Grievance Officer:
          </p>
          <div className="mt-3 rounded-2xl bg-neutral-50 border border-neutral-200 p-4 text-xs space-y-1">
            <p><strong>Grievance Officer:</strong> TrustCart Compliance Desk (Demo)</p>
            <p><strong>Email:</strong> support@trustcart.demo</p>
            <p><strong>Response SLA:</strong> Acknowledgment within 24 hours; resolution within 15 days.</p>
            <p>
              <strong>Web Form:</strong>{" "}
              <Link href="/contact" className="text-blue-600 underline">Contact Support</Link>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

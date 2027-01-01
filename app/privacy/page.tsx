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
          Effective Date: January 2027 · Aligned with India&apos;s Digital Personal Data Protection (DPDP) Act, 2023,
          Information Technology Act, 2000, IT Rules, 2021 &amp; CERT-In Directions, 2022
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
            <p className="font-bold text-neutral-900">CERT-In &amp; Security Logs</p>
            <p className="text-neutral-500 mt-0.5">Active abuse monitoring &amp; incident logging against cyber threats.</p>
          </div>
        </div>
      </div>

      <div className="card p-6 sm:p-8 space-y-6 text-sm text-neutral-700 leading-relaxed">
        <section>
          <h2 className="font-bold text-base text-neutral-900">1. Scope &amp; Government Regulatory Alignment</h2>
          <p className="mt-1.5">
            This Privacy Policy governs how <strong>TrustCart</strong> (&ldquo;Platform&rdquo;, &ldquo;we&rdquo;,
            &ldquo;our&rdquo;) collects, processes, stores, and protects data across Buyers, Sellers, Credential Issuers,
            Visitors, and unauthorized/malicious actors in compliance with the{" "}
            <strong>Digital Personal Data Protection Act, 2023 (DPDP Act)</strong>, the{" "}
            <strong>Information Technology Act, 2000</strong>, the{" "}
            <strong>IT (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011</strong>,
            and <strong>CERT-In Cyber Security Directions, 2022</strong>.
          </p>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">2. Data Collected by Role &amp; Purpose Limitation</h2>
          <ul className="mt-2 list-disc pl-5 space-y-1.5">
            <li>
              <strong>Buyers:</strong> Full name, email address, mobile number, and shipping addresses (city, state,
              pincode, country) collected strictly to process orders, escrow deliveries, and dispute resolution.
            </li>
            <li>
              <strong>Sellers &amp; Issuers:</strong> Owner name, business/shop name, category, business address, optional
              GSTIN, and registration metadata displayed to meet transparency requirements under the Consumer Protection
              (E-Commerce) Rules, 2020.
            </li>
            <li>
              <strong>Web3 Wallet &amp; Decentralized Identity:</strong> Public wallet addresses (<code>did:pkh</code>)
              and Sign-In With Ethereum (SIWE) nonces/signatures. <strong>TrustCart never requests, collects, or stores
              private keys or seed phrases.</strong>
            </li>
            <li>
              <strong>Cyber Security &amp; Anti-Abuse Telemetry:</strong> IP rate-limiting buckets, HTTP request metadata,
              failed login attempts, and administrative audit logs collected under legitimate security interest to detect
              and block DDoS, credential stuffing, SQL injection, and fraudulent transactions.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">3. Zero Personal Data On-Chain (Blockchain Privacy)</h2>
          <p className="mt-1.5">
            Because public blockchains are immutable, TrustCart <strong>never writes personal names, emails, phone
            numbers, physical addresses, or raw credential documents</strong> onto Polygon Amoy. Only cryptographic
            credential hashes, expiry timestamps, revocation flags, and public wallet addresses are stored on-chain—ensuring
            full compatibility with the DPDP Act&apos;s right to erasure.
          </p>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">4. AI Claim Auditing (Google Gemini)</h2>
          <p className="mt-1.5">
            When sellers submit product descriptions and claims for AI verification, only listing text and credential
            claim metadata are processed server-side via Google Gemini. Personal buyer data is never sent to AI models
            for claim auditing.
          </p>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">5. Security Safeguards, Retention &amp; Cyber Incident Reporting</h2>
          <ul className="mt-2 list-disc pl-5 space-y-1.5">
            <li>Passwords are hashed with per-user random 16-byte salts using <code>scrypt</code> and verified with timing-safe comparisons.</li>
            <li>Sessions use <code>HttpOnly</code>, <code>SameSite=Lax</code> cookies with HMAC-SHA256 signatures.</li>
            <li>Ephemeral Demo accounts and demo orders are automatically tagged and purged on session cleanup.</li>
            <li>Security logs relating to suspected cyber attacks, unauthorized access, or fraud may be preserved and shared with <strong>CERT-In</strong> or law enforcement agencies as required by Indian law.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">6. Your Rights as a Data Principal (DPDP Act, 2023)</h2>
          <ul className="mt-2 list-disc pl-5 space-y-1">
            <li>Right to access a summary of personal data processed and processing purposes.</li>
            <li>Right to correction, completion, and updating of personal data via <Link href="/profile" className="text-blue-600 underline">Profile &amp; Settings</Link>.</li>
            <li>Right to withdraw consent and request erasure of off-chain personal data.</li>
            <li>Right to grievance redressal and nomination under the DPDP Act.</li>
          </ul>
        </section>

        <section>
          <h2 className="font-bold text-base text-neutral-900">7. Grievance Officer &amp; Contact</h2>
          <div className="mt-2 rounded-2xl bg-neutral-50 border border-neutral-200 p-4 text-xs space-y-1">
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

"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const faqItems = [
  {
    q: "How does TrustCart verify product claims?",
    a: "Sellers attach W3C Verifiable Credentials 2.0 (ES256 signed JWTs) issued by authorized organizations. Gemini AI extracts claims from the listing and compares them against those credentials, while cryptographic signature validation and on-chain revocation checks determine the final trust badge.",
  },
  {
    q: "Can AI mark a product as verified on its own?",
    a: "No. Gemini AI provides assistive claim extraction and mismatch detection only. Only valid, unexpired, and unrevoked cryptographic signatures from trusted issuers grant a Verified status.",
  },
  {
    q: "How does Polygon Amoy escrow protect my payment?",
    a: "When you pay via Blockchain Escrow, funds are locked in TrustCartEscrow.sol (capped at 0.05 POL per order on testnet) until you explicitly confirm delivery in your wallet. Sellers cannot release escrow funds on their own.",
  },
  {
    q: "Do I need MetaMask or real money to test TrustCart?",
    a: "No. You can browse all listings and inspect credentials without logging in, or use Demo Mode and Simulated Escrow with synthetic data and zero real funds.",
  },
  {
    q: "What happens if a seller's credential is revoked?",
    a: "Authorized issuers and admins can revoke credentials at any time with a recorded reason. Revoked credentials immediately fail verification and update the product's trust badge to Revoked.",
  },
];

export default function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="max-w-3xl mx-auto py-6 space-y-8">
      <div className="text-center">
        <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Support</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900 mt-1">
          Frequently Asked Questions
        </h1>
        <p className="text-sm text-neutral-600 mt-2">
          Everything you need to know about AI claim audits, W3C credentials, and escrow protection.
        </p>
      </div>

      <div className="space-y-3">
        {faqItems.map((item, idx) => {
          const open = openIdx === idx;
          return (
            <div key={item.q} className="card overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenIdx(open ? null : idx)}
                className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-semibold text-sm text-neutral-900"
              >
                {item.q}
                <ChevronDown size={16} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
              </button>
              {open && <p className="px-6 pb-5 text-sm text-neutral-600 leading-relaxed">{item.a}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

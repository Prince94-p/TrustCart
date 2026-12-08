"use client";
import { FlaskConical, ExternalLink } from "lucide-react";

export default function TestnetBanner() {
  return (
    <div className="bg-neutral-900 text-neutral-200 text-xs">
      <div className="mx-auto max-w-7xl px-4 py-1.5 flex flex-wrap gap-2 items-center justify-between">
        <span className="flex items-center gap-2 font-medium">
          <FlaskConical size={13} className="text-emerald-400" />
          Demo environment · Polygon Amoy testnet · Synthetic credentials · No real funds
        </span>
        <a
          className="underline font-medium text-neutral-300 hover:text-white inline-flex items-center gap-1"
          href="https://faucet.polygon.technology/"
          target="_blank"
          rel="noreferrer"
        >
          Get test POL <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}

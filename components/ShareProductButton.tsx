"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  Check,
  Copy,
  Mail,
  MessageCircle,
  Share2,
  X as CloseIcon,
} from "lucide-react";

interface ShareProductButtonProps {
  productId: string;
  productTitle: string;
  sellerName?: string;
  inrPrice?: number;
  variant?: "button" | "icon";
}

export default function ShareProductButton({
  productId,
  productTitle,
  sellerName,
  inrPrice,
  variant = "button",
}: ShareProductButtonProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [open]);

  const getProductUrl = () => {
    if (typeof window === "undefined") return `/product/${productId}`;
    return `${window.location.origin}/product/${productId}`;
  };

  const shareText = `Check out "${productTitle}"${sellerName ? ` by ${sellerName}` : ""}${
    inrPrice ? ` (₹${inrPrice.toLocaleString("en-IN")})` : ""
  } on TrustCart — verified claims & escrow protection:`;

  const copyLink = async () => {
    const url = getProductUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Product link copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link");
    }
  };

  const handleNativeShare = async () => {
    const url = getProductUrl();
    try {
      await navigator.share({
        title: `${productTitle} | TrustCart`,
        text: shareText,
        url,
      });
      setOpen(false);
    } catch {
      // User cancelled native share sheet
    }
  };

  const url = getProductUrl();
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${url}`)}`;
  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(url)}`;
  const mailHref = `mailto:?subject=${encodeURIComponent(`${productTitle} on TrustCart`)}&body=${encodeURIComponent(`${shareText}\n\n${url}`)}`;

  return (
    <div ref={containerRef} className="relative inline-block">
      {variant === "icon" ? (
        <button
          type="button"
          aria-label="Share product"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOpen((v) => !v);
          }}
          className="h-8 w-8 rounded-full flex items-center justify-center backdrop-blur-md border bg-white/90 border-neutral-200 text-neutral-600 hover:text-blue-600 hover:border-blue-200 transition shadow-sm"
        >
          <Share2 size={14} />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="btn btn-secondary !py-2 !px-3.5 text-xs"
          aria-expanded={open}
          aria-label="Share product"
        >
          <Share2 size={14} /> Share
        </button>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            className="absolute right-0 mt-2 w-72 rounded-2xl bg-white border border-neutral-200 shadow-xl p-3.5 z-50 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-900">Share Product</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close share menu"
                className="text-neutral-400 hover:text-neutral-700 p-0.5 rounded-md"
              >
                <CloseIcon size={14} />
              </button>
            </div>

            {/* Copy link bar */}
            <div className="flex items-center gap-1.5 rounded-xl bg-neutral-50 border border-neutral-200 p-1.5">
              <input
                type="text"
                readOnly
                value={url}
                aria-label="Product link"
                className="flex-1 min-w-0 bg-transparent text-[11px] font-mono text-neutral-600 px-1.5 outline-none truncate"
              />
              <button
                type="button"
                onClick={copyLink}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1.5 text-[11px] font-semibold shrink-0 transition"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2 text-neutral-700 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-800 transition"
              >
                <MessageCircle size={14} className="text-emerald-600" /> WhatsApp
              </a>

              <a
                href={xHref}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2 text-neutral-700 hover:bg-neutral-100 transition"
              >
                <Share2 size={14} className="text-neutral-700" /> Post on X
              </a>

              <a
                href={mailHref}
                className="flex items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2 text-neutral-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-800 transition"
              >
                <Mail size={14} className="text-blue-600" /> Email
              </a>

              {canNativeShare && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="flex items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2 text-neutral-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-800 transition"
                >
                  <Share2 size={14} className="text-blue-600" /> More…
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

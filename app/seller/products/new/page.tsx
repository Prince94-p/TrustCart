"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ClaimVerificationState,
  CredentialRecord,
  PRODUCT_CATEGORIES,
} from "@/lib/types";
import { toast } from "sonner";
import { AlertTriangle, ImagePlus, Sparkles, Upload } from "lucide-react";

interface AiClaimResult {
  claim: string;
  status: ClaimVerificationState;
  credentialId: string | null;
  reason: string;
}

export default function AddProductPage() {
  const router = useRouter();
  const [title, setTitle] = useState("Organic Handmade Honey");
  const [description, setDescription] = useState(
    "Raw wildflower honey harvested in small batches. 100% Organic, FSSAI Registered, Locally Produced."
  );
  const [categorySelect, setCategorySelect] = useState<string>("Food and Agriculture");
  const [customCategory, setCustomCategory] = useState("");
  const [pricePol, setPricePol] = useState("0.032");
  const [imageUrl, setImageUrl] = useState(
    "https://images.unsplash.com/photo-1587049352851-8d4e89133924?w=900"
  );
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [claimsInput, setClaimsInput] = useState("100% Organic, FSSAI Registered, Locally Produced");
  const [credentials, setCredentials] = useState<CredentialRecord[]>([]);
  const [selectedCredIds, setSelectedCredIds] = useState<string[]>([]);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiReport, setAiReport] = useState<{
    engine: string;
    overallRisk: "low" | "medium" | "high";
    summary: string;
    claims: AiClaimResult[];
  } | null>(null);

  useEffect(() => {
    fetch("/api/credentials")
      .then((r) => r.json())
      .then((d) => {
        const list = (d.credentials || []) as CredentialRecord[];
        setCredentials(list);
        setSelectedCredIds(
          list.filter((c) => c.id === "VC-2026-HONEY-ORG" || c.id === "VC-2026-HONEY-FSSAI").map((c) => c.id)
        );
      });
  }, []);

  const resolvedCategory =
    categorySelect === "__other__" ? customCategory.trim() || "Other Products" : categorySelect;

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      toast.error("Image must be under 3 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageUrl(reader.result);
        setUploadedFileName(file.name);
        toast.success(`Loaded "${file.name}" from device`);
      }
    };
    reader.readAsDataURL(file);
  };

  const runAiVerification = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const claims = claimsInput
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);

      const res = await fetch("/api/ai/verify-claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product: title,
          description,
          claims,
          credentialIds: selectedCredIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || "AI service unavailable");
        toast.error(data.error || "AI service unavailable");
        return;
      }
      setAiReport(data);
      toast.success("Gemini AI claim verification completed");
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Network error");
    } finally {
      setAiLoading(false);
    }
  };

  const submitProduct = async (status: "published" | "draft") => {
    if (categorySelect === "__other__" && !customCategory.trim()) {
      toast.error("Please write your custom category name");
      return;
    }

    const rawClaims = claimsInput
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);

    const claimsPayload = aiReport
      ? aiReport.claims.map((c) => ({
          claimText: c.claim,
          status: c.status,
          reason: c.reason,
          credentialId: c.credentialId,
        }))
      : rawClaims.map((c) => ({
          claimText: c,
          status: "unverified" as ClaimVerificationState,
          reason: "AI verification not run yet; unverified until checked against valid credentials.",
          credentialId: null,
        }));

    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description,
        category: resolvedCategory,
        pricePol: Number(pricePol),
        imageUrl,
        status,
        claims: claimsPayload,
        aiReport: aiReport
          ? {
              engine: aiReport.engine,
              overallRisk: aiReport.overallRisk,
              summary: aiReport.summary,
              reportJson: aiReport,
            }
          : undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Sign in as a Seller on /login first");
      return;
    }
    toast.success(status === "draft" ? "Saved as draft" : "Product published to SQLite marketplace!");
    router.push(`/product/${data.id}`);
  };

  return (
    <div className="max-w-3xl mx-auto py-4">
      <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Add Product</p>
      <h1 className="text-3xl font-extrabold text-neutral-900 mt-1">Create listing & verify claims</h1>
      <p className="text-sm text-neutral-500 mt-1">
        Upload a product photo from your device, attach W3C credentials, and run Gemini AI claim verification.
      </p>

      <div className="card p-6 mt-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block text-xs font-semibold text-neutral-700">
            Product Name
            <input className="field mt-1.5" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <div>
            <label className="block text-xs font-semibold text-neutral-700">
              Category
              <select
                className="field mt-1.5"
                value={categorySelect}
                onChange={(e) => setCategorySelect(e.target.value)}
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="__other__">Other (Write your own category)</option>
              </select>
            </label>
            {categorySelect === "__other__" && (
              <input
                className="field mt-2"
                placeholder="Write custom category (e.g. Herbal Tea)"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
              />
            )}
          </div>
        </div>

        <label className="block text-xs font-semibold text-neutral-700">
          Product Description
          <textarea
            className="field mt-1.5"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>

        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block text-xs font-semibold text-neutral-700">
            Price (POL · max 0.05 testnet cap)
            <input
              type="number"
              step="0.001"
              min="0.001"
              max="0.05"
              className="field mt-1.5"
              value={pricePol}
              onChange={(e) => setPricePol(e.target.value)}
            />
          </label>
          <label className="block text-xs font-semibold text-neutral-700">
            Image URL (or upload below)
            <input
              className="field mt-1.5"
              value={imageUrl.startsWith("data:") ? "" : imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);
                setUploadedFileName(null);
              }}
              placeholder="https://..."
            />
          </label>
        </div>

        {/* Upload Image from Device */}
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-neutral-100/70 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt="Product preview"
                className="h-16 w-16 rounded-xl object-cover border border-neutral-200 bg-white"
              />
            ) : (
              <div className="h-16 w-16 rounded-xl bg-neutral-200 flex items-center justify-center text-neutral-500">
                <ImagePlus size={20} />
              </div>
            )}
            <div>
              <p className="text-xs font-bold text-neutral-800">
                {uploadedFileName ? `Uploaded: ${uploadedFileName}` : "Upload product photo from device"}
              </p>
              <p className="text-[11px] text-neutral-500 mt-0.5">PNG, JPG, WebP up to 3 MB</p>
            </div>
          </div>

          <label className="btn btn-secondary cursor-pointer text-xs !py-2 !px-4">
            <Upload size={14} /> Choose File
            <input
              type="file"
              accept="image/*"
              onChange={handleImageFileChange}
              className="hidden"
            />
          </label>
        </div>

        <label className="block text-xs font-semibold text-neutral-700">
          Product Claims (comma-separated)
          <input
            className="field mt-1.5"
            value={claimsInput}
            onChange={(e) => {
              setClaimsInput(e.target.value);
              setAiReport(null);
            }}
          />
        </label>

        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-neutral-700">Attach Verifiable Credentials</span>
            <Link href="/seller/credentials" className="text-xs text-blue-600 font-semibold hover:underline">
              Issue new VC →
            </Link>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto border border-neutral-200 rounded-xl p-3 bg-white">
            {credentials.map((c) => (
              <label key={c.id} className="flex items-center justify-between gap-2 text-xs py-1">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedCredIds.includes(c.id)}
                    onChange={(e) => {
                      setSelectedCredIds(
                        e.target.checked
                          ? [...selectedCredIds, c.id]
                          : selectedCredIds.filter((x) => x !== c.id)
                      );
                      setAiReport(null);
                    }}
                  />
                  <span className="font-semibold text-neutral-800">{c.name}</span>
                  <span className="font-mono text-neutral-400">({c.id})</span>
                </span>
                <span className={c.revoked ? "text-red-600 font-bold" : "text-emerald-700 font-semibold"}>
                  {c.revoked ? "REVOKED" : "ACTIVE"}
                </span>
              </label>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={aiLoading}
          onClick={runAiVerification}
          className="btn btn-secondary w-full py-3"
        >
          <Sparkles size={16} className="text-blue-600" />
          {aiLoading ? "Running Gemini AI Claim Check..." : "Run AI Verification (Gemini)"}
        </button>

        {aiError && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 flex gap-2.5 items-start">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Gemini AI Unavailable</p>
              <p className="mt-1">{aiError}</p>
              <p className="mt-1 text-neutral-600">
                You can still publish the listing — claims without verified credentials will be clearly marked{" "}
                <b>Unverified</b>.
              </p>
            </div>
          </div>
        )}

        {aiReport && (
          <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-bold text-sm text-neutral-900">AI Verification Report</p>
              <span className="text-xs font-bold uppercase text-blue-700">Risk: {aiReport.overallRisk}</span>
            </div>
            <p className="text-xs text-neutral-600">{aiReport.summary}</p>
            <div className="space-y-1.5 pt-2">
              {aiReport.claims.map((c) => (
                <div key={c.claim} className="rounded-xl bg-white border border-neutral-200 p-2.5 text-xs flex justify-between gap-2">
                  <div>
                    <span className="font-bold text-neutral-900">{c.claim}</span>
                    <p className="text-neutral-500 mt-0.5">{c.reason}</p>
                  </div>
                  <span className="font-bold uppercase shrink-0">{c.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-3 pt-2">
          <button type="button" onClick={() => submitProduct("draft")} className="btn btn-secondary py-3">
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => submitProduct("published")}
            className="btn btn-primary bg-blue-600 hover:bg-blue-700 py-3"
          >
            Publish Product
          </button>
        </div>
      </div>
    </div>
  );
}

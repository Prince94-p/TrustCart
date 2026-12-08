import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export default function NotFound() {
  return (
    <div className="max-w-lg mx-auto card p-10 text-center mt-8">
      <div className="mx-auto w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
        <ShieldAlert size={24} />
      </div>
      <h1 className="text-2xl font-extrabold">Page not found</h1>
      <p className="text-slate-500 text-sm mt-2">
        This route does not exist in the TrustCart prototype. Use the marketplace to explore verified listings.
      </p>
      <Link href="/" className="btn btn-primary mt-6">
        Back to Marketplace
      </Link>
    </div>
  );
}

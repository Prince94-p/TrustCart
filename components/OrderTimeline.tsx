"use client";
const steps = ["FUNDED", "SHIPPED", "DELIVERED"];

export default function OrderTimeline({ status }: { status: string }) {
  const isRefunded = status === "REFUNDED";
  const idx = isRefunded ? 0 : steps.indexOf(status);

  return (
    <div className="space-y-4">
      {steps.map((s, i) => {
        const active = isRefunded ? i === 0 : i <= idx;
        const completed = isRefunded ? i === 0 : i < idx;
        return (
          <div key={s} className="flex gap-3 items-center">
            <div
              className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold ${
                active ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-400"
              }`}
            >
              {completed ? "✓" : i + 1}
            </div>
            <div>
              <p className={`font-bold text-sm ${active ? "text-slate-900" : "text-slate-400"}`}>{s}</p>
              <p className="text-xs text-slate-500">
                {["Funds held in escrow", "Seller marked the order as shipped", "Buyer confirms delivery and funds release"][i]}
              </p>
            </div>
          </div>
        );
      })}
      {isRefunded && <p className="text-red-600 font-bold text-sm">↩ REFUNDED · Demo refund claimed</p>}
    </div>
  );
}

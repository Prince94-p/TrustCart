"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { fetchJsonWithWakeup } from "@/lib/backendHealth";

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  is_read: number;
  created_at: string;
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationRow[]>([]);

  const load = () => {
    fetchJsonWithWakeup<{ notifications?: NotificationRow[] }>("/api/notifications")
      .then((d) => setItems(d.notifications || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const unread = items.filter((n) => !n.is_read).length;

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    setItems((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  };

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Notifications"
        onClick={() => setOpen((o) => !o)}
        className="relative h-8 w-8 rounded-full border border-neutral-200 bg-white flex items-center justify-center text-neutral-600 hover:text-neutral-900 transition"
      >
        <Bell size={14} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-blue-600 ring-2 ring-white" />
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white border border-neutral-200 shadow-xl p-3 z-50 space-y-2">
          <div className="flex items-center justify-between px-1 pb-1 border-b border-neutral-100">
            <span className="text-xs font-bold text-neutral-900">Notifications</span>
            {unread > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
              >
                <CheckCheck size={12} /> Mark all read
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <p className="text-xs text-neutral-500 py-4 text-center">No notifications yet.</p>
          ) : (
            <div className="max-h-64 overflow-y-auto space-y-1.5">
              {items.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl p-2.5 text-xs ${n.is_read ? "bg-neutral-50" : "bg-blue-50/60"}`}
                >
                  <p className="font-semibold text-neutral-900">{n.title}</p>
                  <p className="text-neutral-600 mt-0.5">{n.message}</p>
                  {n.link && (
                    <Link
                      href={n.link}
                      onClick={() => setOpen(false)}
                      className="text-blue-600 font-semibold underline mt-1 inline-block"
                    >
                      View details
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

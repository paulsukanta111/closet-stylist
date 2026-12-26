"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Item, SavedOutfit } from "@/lib/types";
import { ClosetView } from "@/components/ClosetView";
import { StylistView } from "@/components/StylistView";
import { SavedView } from "@/components/SavedView";

type Tab = "closet" | "stylist" | "saved";

export default function Home() {
  const [tab, setTab] = useState<Tab>("closet");
  const [items, setItems] = useState<Item[]>([]);
  const [saved, setSaved] = useState<SavedOutfit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api<{ items: Item[] }>("/api/items"), api<{ saved: SavedOutfit[] }>("/api/saved")])
      .then(([a, b]) => {
        setItems(a.items);
        setSaved(b.saved);
      })
      .catch((e) => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const tabs: { id: Tab; label: string }[] = [
    { id: "closet", label: `Closet (${items.length})` },
    { id: "stylist", label: "Stylist" },
    { id: "saved", label: `Saved (${saved.length})` },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-stone-900">Closet Stylist</h1>
          <p className="text-stone-500">Upload your clothes. Get outfits.</p>
        </div>
        <nav className="flex gap-1 rounded-full bg-white p-1 shadow-sm ring-1 ring-stone-200">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                tab === t.id ? "bg-stone-900 text-white" : "text-stone-600 hover:text-stone-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {error && (
        <div className="mb-6 rounded-2xl bg-red-50 p-4 text-sm text-red-700 ring-1 ring-red-200">
          <p className="font-medium">Couldn&apos;t load your closet.</p>
          <p>{error}</p>
          <p className="mt-1 text-red-600/80">Check .env.local and that you ran supabase/schema.sql.</p>
        </div>
      )}

      {loading ? (
        <p className="py-12 text-center text-stone-400">Loading your closet…</p>
      ) : tab === "closet" ? (
        <ClosetView items={items} setItems={setItems} />
      ) : tab === "stylist" ? (
        <StylistView items={items} onSaved={(s) => setSaved((prev) => [s, ...prev])} />
      ) : (
        <SavedView items={items} saved={saved} setSaved={setSaved} />
      )}
    </main>
  );
}

"use client";

import { useMemo, useState } from "react";
import { api } from "@/lib/client";
import type { Item, Outfit, SavedOutfit, StylistResult } from "@/lib/types";
import { OutfitCard } from "./OutfitCard";
import { ItemThumb } from "./ItemCard";

const PRESETS = ["Office Monday", "Casual weekend brunch", "Date night", "Wedding guest", "Travel day", "Gym to coffee"];

interface Props {
  items: Item[];
  onSaved: (s: SavedOutfit) => void;
}

export function StylistView({ items, onSaved }: Props) {
  const [occasion, setOccasion] = useState("");
  const [weather, setWeather] = useState("");
  const [vibe, setVibe] = useState("");
  const [count, setCount] = useState(4);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StylistResult | null>(null);
  const [lastRequest, setLastRequest] = useState("");
  const [savedTitles, setSavedTitles] = useState<Set<string>>(new Set());

  const itemsById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  async function generate(e?: React.FormEvent) {
    e?.preventDefault();
    if (!occasion.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api<StylistResult>("/api/outfits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ occasion, weather, vibe, count }),
      });
      setResult(data);
      setLastRequest([occasion, weather, vibe].filter(Boolean).join(" · "));
      setSavedTitles(new Set());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function save(outfit: Outfit) {
    try {
      const { saved } = await api<{ saved: SavedOutfit }>("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...outfit, request: lastRequest }),
      });
      setSavedTitles((s) => new Set(s).add(outfit.title));
      onSaved(saved);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const input = "w-full rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm";

  return (
    <div className="space-y-8">
      <form onSubmit={generate} className="space-y-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200">
        <div>
          <label className="text-sm font-medium text-stone-700">What&apos;s the occasion?</label>
          <input
            className={`${input} mt-1`}
            placeholder="e.g. First day at a new job"
            value={occasion}
            onChange={(e) => setOccasion(e.target.value)}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                type="button"
                key={p}
                onClick={() => setOccasion(p)}
                className="rounded-full bg-stone-100 px-3 py-1 text-xs text-stone-600 hover:bg-stone-200"
              >
                {p}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium text-stone-700">Weather (optional)</label>
            <input
              className={`${input} mt-1`}
              placeholder="e.g. 12°C and rainy"
              value={weather}
              onChange={(e) => setWeather(e.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium text-stone-700">Vibe or wishes (optional)</label>
            <input
              className={`${input} mt-1`}
              placeholder="e.g. Minimal, want to wear my green jacket"
              value={vibe}
              onChange={(e) => setVibe(e.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="flex items-center gap-2 text-sm text-stone-600">
            Outfits:
            <select className="rounded-lg border border-stone-300 px-2 py-1" value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={loading || !occasion.trim() || items.length === 0}
            className="rounded-full bg-stone-900 px-6 py-2.5 text-sm font-medium text-white hover:bg-stone-700 disabled:opacity-50"
          >
            {loading ? "Styling… (up to a minute)" : "Style me ✨"}
          </button>
        </div>
        {items.length === 0 && <p className="text-sm text-amber-700">Upload some clothes in the Closet tab first.</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>

      {result && (
        <>
          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-stone-900">Your outfits</h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {result.outfits.map((o) => (
                <OutfitCard
                  key={o.title}
                  title={o.title}
                  itemIds={o.item_ids}
                  newItems={o.new_items}
                  explanation={o.explanation}
                  stylingTips={o.styling_tips}
                  itemsById={itemsById}
                  action={
                    <button
                      onClick={() => save(o)}
                      disabled={savedTitles.has(o.title)}
                      className="shrink-0 rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-700 hover:bg-stone-200 disabled:opacity-60"
                    >
                      {savedTitles.has(o.title) ? "Saved ♥" : "Save ♡"}
                    </button>
                  }
                />
              ))}
            </div>
          </section>

          {result.shopping_list.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xl font-semibold text-stone-900">Worth adding to your closet</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {result.shopping_list.map((s) => (
                  <div key={s.name} className="rounded-3xl bg-amber-50 p-5 ring-1 ring-amber-200">
                    <p className="font-semibold text-amber-950">{s.name}</p>
                    <p className="text-xs capitalize text-amber-800">
                      {s.category} · {s.color}
                    </p>
                    <p className="mt-2 text-sm text-amber-900">{s.why}</p>
                    {s.pairs_with_item_ids.length > 0 && (
                      <div className="mt-3">
                        <p className="mb-1 text-xs text-amber-800">Goes with:</p>
                        <div className="flex flex-wrap gap-2">
                          {s.pairs_with_item_ids
                            .map((id) => itemsById.get(id))
                            .filter((x): x is Item => Boolean(x))
                            .slice(0, 6)
                            .map((item) => (
                              <div key={item.id} className="w-14" title={item.name}>
                                <div className="h-14 w-14">
                                  <ItemThumb item={item} />
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

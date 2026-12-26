"use client";

import { useMemo } from "react";
import { api } from "@/lib/client";
import type { Item, SavedOutfit } from "@/lib/types";
import { OutfitCard } from "./OutfitCard";

interface Props {
  items: Item[];
  saved: SavedOutfit[];
  setSaved: React.Dispatch<React.SetStateAction<SavedOutfit[]>>;
}

export function SavedView({ items, saved, setSaved }: Props) {
  const itemsById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  async function remove(id: string) {
    await api(`/api/saved?id=${id}`, { method: "DELETE" });
    setSaved((prev) => prev.filter((s) => s.id !== id));
  }

  if (saved.length === 0) {
    return <p className="py-12 text-center text-stone-500">No saved outfits yet. Save the ones you love from the Stylist tab.</p>;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {saved.map((s) => (
        <div key={s.id} className="space-y-1">
          {s.request && <p className="px-2 text-xs text-stone-400">For: {s.request}</p>}
          <OutfitCard
            title={s.title}
            itemIds={s.item_ids}
            newItems={s.new_items}
            explanation={s.explanation}
            stylingTips={s.styling_tips}
            itemsById={itemsById}
            action={
              <button onClick={() => remove(s.id)} className="shrink-0 text-xs text-stone-400 hover:text-red-600">
                Remove
              </button>
            }
          />
        </div>
      ))}
    </div>
  );
}

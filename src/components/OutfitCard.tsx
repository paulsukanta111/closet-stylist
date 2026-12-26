"use client";

import type { Item, NewItemSuggestion } from "@/lib/types";
import { ItemThumb } from "./ItemCard";

interface Props {
  title: string;
  itemIds: string[];
  newItems: NewItemSuggestion[];
  explanation: string | null;
  stylingTips: string | null;
  itemsById: Map<string, Item>;
  action?: React.ReactNode;
}

export function OutfitCard({ title, itemIds, newItems, explanation, stylingTips, itemsById, action }: Props) {
  const owned = itemIds.map((id) => itemsById.get(id)).filter((x): x is Item => Boolean(x));
  const missing = itemIds.length - owned.length;

  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold text-stone-900">{title}</h3>
        {action}
      </div>

      <div className="flex flex-wrap gap-3">
        {owned.map((item) => (
          <div key={item.id} className="w-24">
            <ItemThumb item={item} size="sm" />
            <p className="mt-1 line-clamp-2 text-xs text-stone-600">{item.name}</p>
          </div>
        ))}
        {newItems.map((n) => (
          <div key={n.name} className="w-24" title={n.why}>
            <div className="flex h-24 w-24 flex-col items-center justify-center rounded-xl border-2 border-dashed border-amber-300 bg-amber-50 p-2 text-center">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-700">New</span>
              <span className="text-xs text-amber-900">{n.color}</span>
            </div>
            <p className="mt-1 line-clamp-2 text-xs text-stone-600">{n.name}</p>
          </div>
        ))}
      </div>
      {missing > 0 && (
        <p className="text-xs text-stone-400">
          {missing} item{missing > 1 ? "s" : ""} from this outfit {missing > 1 ? "are" : "is"} no longer in your closet.
        </p>
      )}

      {explanation && <p className="text-sm text-stone-700">{explanation}</p>}
      {stylingTips && (
        <p className="rounded-xl bg-stone-50 p-3 text-sm text-stone-600">
          <span className="font-medium text-stone-800">Styling tip: </span>
          {stylingTips}
        </p>
      )}
      {newItems.length > 0 && (
        <ul className="space-y-1 text-sm text-amber-900">
          {newItems.map((n) => (
            <li key={n.name}>
              <span className="font-medium">+ {n.name}:</span> {n.why}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

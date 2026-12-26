"use client";

import type { Item } from "@/lib/types";

export function ItemThumb({ item, size = "md" }: { item: Item; size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-24 w-24" : "aspect-square w-full";
  return (
    <div className={`${box} overflow-hidden rounded-xl bg-stone-100`}>
      {item.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full items-center justify-center text-xs text-stone-400">no image</div>
      )}
    </div>
  );
}

export function ItemCard({ item, onClick }: { item: Item; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group flex flex-col gap-2 rounded-2xl bg-white p-2 text-left shadow-sm ring-1 ring-stone-200 transition hover:shadow-md"
    >
      <ItemThumb item={item} />
      <div className="px-1 pb-1">
        <p className="line-clamp-1 text-sm font-medium text-stone-800">{item.name}</p>
        <p className="text-xs capitalize text-stone-500">
          {item.subcategory || item.category} · {item.colors.slice(0, 2).join(", ")}
        </p>
      </div>
    </button>
  );
}

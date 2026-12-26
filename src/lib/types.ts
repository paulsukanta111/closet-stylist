// Shared shapes used by both the API routes and the UI.

export const CATEGORIES = ["top", "bottom", "dress", "outerwear", "shoes", "accessory"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Item {
  id: string;
  created_at: string;
  image_path: string;
  image_url?: string | null;
  name: string;
  category: Category;
  subcategory: string | null;
  colors: string[];
  pattern: string | null;
  material: string | null;
  formality: number | null;
  seasons: string[];
  style_tags: string[];
  notes: string | null;
}

/** A piece the stylist suggests that is not in your closet. */
export interface NewItemSuggestion {
  name: string;
  category: Category;
  color: string;
  why: string;
}

export interface Outfit {
  title: string;
  item_ids: string[];
  new_items: NewItemSuggestion[];
  explanation: string;
  styling_tips: string;
}

export interface ShoppingSuggestion {
  name: string;
  category: Category;
  color: string;
  why: string;
  pairs_with_item_ids: string[];
}

export interface StylistResult {
  outfits: Outfit[];
  shopping_list: ShoppingSuggestion[];
}

export interface SavedOutfit {
  id: string;
  created_at: string;
  request: string | null;
  title: string;
  item_ids: string[];
  new_items: NewItemSuggestion[];
  explanation: string | null;
  styling_tips: string | null;
}

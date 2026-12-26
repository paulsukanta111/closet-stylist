import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { CATEGORIES, type Item, type StylistResult } from "./types";

// Claude Opus 5.6. Requires 30-day data retention on your Anthropic org.
const MODEL = "claude-opus-5-6";

// If Claude's safety classifiers decline a request, the API re-runs it on a
// fallback model inside the same call instead of returning a refusal.
const FALLBACK = {
  betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[],
  fallbacks: "default" as const,
};

const client = new Anthropic(); // reads ANTHROPIC_API_KEY

export class StylistError extends Error {}

const Category = z.enum(CATEGORIES);

/* ------------------------------------------------------------------ */
/* 1. Tagging: one photo in, structured description out               */
/* ------------------------------------------------------------------ */

const ItemTagsSchema = z.object({
  is_clothing: z
    .boolean()
    .describe("false if the photo does not show a clothing item, shoe or accessory"),
  name: z.string().describe('Short descriptive name, e.g. "Light-wash slim jeans"'),
  category: Category,
  subcategory: z.string().describe('e.g. "t-shirt", "chinos", "chelsea boots"'),
  colors: z.array(z.string()).describe("Main colors, most dominant first, plain names"),
  pattern: z.string().describe("solid, striped, plaid, floral, graphic, ..."),
  material: z.string().describe('Best guess, e.g. "cotton", "denim", "wool knit"'),
  formality: z.number().int().describe("1 = very casual (gym, lounge) ... 5 = formal (black tie)"),
  seasons: z.array(z.enum(["spring", "summer", "autumn", "winter"])),
  style_tags: z
    .array(z.string())
    .describe('3-6 style words, e.g. "minimal", "streetwear", "smart casual", "preppy"'),
});
export type ItemTags = z.infer<typeof ItemTagsSchema>;

const TAG_SYSTEM = `You are a fashion cataloguer. You look at one photo of a single clothing item \
(or shoe or accessory) and describe it precisely so a stylist can later combine it with other \
pieces without seeing the photo. Ignore the background, hangers, and anything the item is lying on. \
If several items are visible, describe the most prominent one.`;

export async function tagItem(
  imageBase64: string,
  mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif",
): Promise<ItemTags> {
  const tags = await parseWithRetry(() =>
    client.beta.messages.parse({
      ...FALLBACK,
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "low", format: betaZodOutputFormat(ItemTagsSchema) },
      system: TAG_SYSTEM,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data: imageBase64 } },
            { type: "text", text: "Catalogue this item." },
          ],
        },
      ],
    }),
  );
  if (!tags.is_clothing) {
    throw new StylistError("That photo doesn't look like a clothing item. Try another one.");
  }
  tags.formality = Math.min(5, Math.max(1, Math.round(tags.formality)));
  return tags;
}

/* ------------------------------------------------------------------ */
/* 2. Styling: closet (as text) + request in, outfits out             */
/* ------------------------------------------------------------------ */

const NewItemSchema = z.object({
  name: z.string().describe('Specific, shoppable description, e.g. "Olive slim chinos"'),
  category: Category,
  color: z.string(),
  why: z.string().describe("One sentence on why it completes the look"),
});

const StylistSchema = z.object({
  outfits: z.array(
    z.object({
      title: z.string().describe('Catchy 2-5 word name, e.g. "Relaxed Friday Layers"'),
      item_ids: z.array(z.string()).describe("IDs from the closet list, e.g. [\"i3\", \"i7\"]"),
      new_items: z
        .array(NewItemSchema)
        .describe("Pieces NOT in the closet that would complete or elevate this look. Often empty."),
      explanation: z.string().describe("2-3 sentences: why these pieces work together"),
      styling_tips: z.string().describe("Concrete tips: tuck, roll sleeves, which accessories, etc."),
    }),
  ),
  shopping_list: z
    .array(
      NewItemSchema.extend({
        pairs_with_item_ids: z
          .array(z.string())
          .describe("Closet IDs this new piece would combine well with"),
      }),
    )
    .describe("2-4 versatile pieces that would unlock the most new outfits from this closet"),
});

const STYLE_SYSTEM = `You are a warm, practical personal stylist. You build outfits from the \
client's real closet, which is given to you as a list of items with IDs.

Rules:
- Build outfits primarily from closet items, referenced by their exact IDs (like "i4").
- A complete outfit normally has a top + bottom (or a dress) + shoes; add outerwear or accessories \
when the occasion or weather calls for it.
- Never use two items of the same category in a way that doesn't make sense (two pairs of shoes, \
two bottoms).
- Respect the occasion's formality, the weather and the season.
- Make the outfits genuinely different from each other.
- If the closet is missing something a look needs (for example no shoes suit the occasion), put the \
missing piece in that outfit's new_items rather than forcing a bad match. You may also suggest a \
new piece that would clearly elevate a look, but keep most outfits closet-only.
- In shopping_list, suggest versatile pieces that fill real gaps in THIS closet; don't suggest \
things the client already owns.
- Speak to the client directly ("you") in explanations and tips.`;

export interface StyleRequest {
  occasion: string;
  weather?: string;
  vibe?: string;
  count?: number;
}

export async function styleOutfits(items: Item[], req: StyleRequest): Promise<StylistResult> {
  if (items.length === 0) throw new StylistError("Your closet is empty. Upload some clothes first.");

  // Use short IDs in the prompt (i1, i2...) and map back to real UUIDs afterwards.
  const shortToId = new Map<string, string>();
  const closetLines = items.map((item, idx) => {
    const short = `i${idx + 1}`;
    shortToId.set(short, item.id);
    return JSON.stringify({
      id: short,
      name: item.name,
      category: item.category,
      subcategory: item.subcategory,
      colors: item.colors,
      pattern: item.pattern,
      material: item.material,
      formality: item.formality,
      seasons: item.seasons,
      style_tags: item.style_tags,
      notes: item.notes || undefined,
    });
  });

  const count = Math.min(6, Math.max(1, req.count ?? 4));
  const ask = [
    `Occasion: ${req.occasion}`,
    req.weather ? `Weather: ${req.weather}` : null,
    req.vibe ? `Vibe / extra wishes: ${req.vibe}` : null,
    `Give me ${count} outfits and a short shopping list.`,
  ]
    .filter(Boolean)
    .join("\n");

  const raw = await parseWithRetry(() =>
    client.beta.messages.parse({
      ...FALLBACK,
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "medium", format: betaZodOutputFormat(StylistSchema) },
      system: [
        { type: "text", text: STYLE_SYSTEM },
        {
          // The closet changes rarely, so cache it: repeat requests are cheaper and faster.
          type: "text",
          text: `The client's closet (${items.length} items):\n${closetLines.join("\n")}`,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [{ role: "user", content: ask }],
    }),
  );

  // Map short IDs back to UUIDs and drop anything Claude invented.
  const mapIds = (ids: string[]) =>
    [...new Set(ids)].map((s) => shortToId.get(s)).filter((x): x is string => Boolean(x));

  return {
    outfits: raw.outfits
      .map((o) => ({ ...o, item_ids: mapIds(o.item_ids) }))
      .filter((o) => o.item_ids.length > 0 || o.new_items.length > 0),
    shopping_list: raw.shopping_list.map((s) => ({
      ...s,
      pairs_with_item_ids: mapIds(s.pairs_with_item_ids),
    })),
  };
}

/* ------------------------------------------------------------------ */
/* Shared: check stop reasons, retry once if the schema wasn't met    */
/* ------------------------------------------------------------------ */

async function parseWithRetry<T>(
  call: () => Promise<{ stop_reason: string | null; parsed_output: T | null }>,
): Promise<NonNullable<T>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    let res;
    try {
      res = await call();
    } catch (err) {
      // parse() throws on cut-off/invalid JSON; retry that once. Re-throw real API errors.
      if (err instanceof Anthropic.APIError) throw toFriendlyError(err);
      if (attempt === 0) continue;
      throw new StylistError("The stylist returned an unreadable answer. Please try again.");
    }
    if (res.stop_reason === "end_turn" && res.parsed_output) return res.parsed_output as NonNullable<T>;
    if (res.stop_reason === "refusal") {
      throw new StylistError("The stylist couldn't help with that request.");
    }
    // schema_enforcement_failed, max_tokens, or an empty reply: discard and try once more.
  }
  throw new StylistError("The stylist couldn't produce a valid answer. Please try again.");
}

function toFriendlyError(err: InstanceType<typeof Anthropic.APIError>): Error {
  if (err instanceof Anthropic.AuthenticationError) {
    return new StylistError("Claude API key is missing or invalid. Check ANTHROPIC_API_KEY.");
  }
  if (err instanceof Anthropic.RateLimitError) {
    return new StylistError("Too many requests to Claude right now. Wait a moment and retry.");
  }
  if (err instanceof Anthropic.BadRequestError) {
    return new StylistError(`Claude rejected the request: ${err.message}`);
  }
  return new StylistError(`Claude API error (${err.status ?? "network"}). Please try again.`);
}

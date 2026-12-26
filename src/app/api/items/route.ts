import { NextResponse } from "next/server";
import { BUCKET, db, withImageUrls } from "@/lib/supabase";
import { tagItem } from "@/lib/stylist";
import { bad, errorResponse } from "@/lib/http";
import type { Item } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type Allowed = (typeof ALLOWED)[number];
const MAX_BYTES = 4.5 * 1024 * 1024; // the browser resizes photos well below this

/** List the whole closet, newest first. */
export async function GET() {
  try {
    const { data, error } = await db()
      .from("items")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json({ items: await withImageUrls(data as Item[]) });
  } catch (err) {
    return errorResponse(err);
  }
}

/** Upload one photo: Claude tags it, then we store the photo and the tags. */
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return bad("No file uploaded.");
    if (!ALLOWED.includes(file.type as Allowed)) return bad("Use a JPEG, PNG, WebP or GIF image.");
    if (file.size > MAX_BYTES) return bad("Image is too large (max 4.5 MB).");

    const bytes = Buffer.from(await file.arrayBuffer());

    // 1. Ask Claude to describe the item.
    const tags = await tagItem(bytes.toString("base64"), file.type as Allowed);

    // 2. Store the photo.
    const ext = file.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${crypto.randomUUID()}.${ext}`;
    const up = await db().storage.from(BUCKET).upload(path, bytes, { contentType: file.type });
    if (up.error) throw up.error;

    // 3. Save the row.
    const { data, error } = await db()
      .from("items")
      .insert({
        image_path: path,
        name: tags.name,
        category: tags.category,
        subcategory: tags.subcategory,
        colors: tags.colors,
        pattern: tags.pattern,
        material: tags.material,
        formality: tags.formality,
        seasons: tags.seasons,
        style_tags: tags.style_tags,
      })
      .select()
      .single();
    if (error) {
      await db().storage.from(BUCKET).remove([path]);
      throw error;
    }

    const [item] = await withImageUrls([data as Item]);
    return NextResponse.json({ item });
  } catch (err) {
    return errorResponse(err);
  }
}

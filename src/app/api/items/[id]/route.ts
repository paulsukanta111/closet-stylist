import { NextResponse } from "next/server";
import { BUCKET, db, withImageUrls } from "@/lib/supabase";
import { bad, errorResponse } from "@/lib/http";
import { CATEGORIES, type Item } from "@/lib/types";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** Fix tags the AI got wrong (name, category, colors, notes...). */
export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const body = await req.json();
    const patch: Record<string, unknown> = {};

    for (const key of ["name", "subcategory", "pattern", "material", "notes"] as const) {
      if (typeof body[key] === "string") patch[key] = body[key].trim();
    }
    for (const key of ["colors", "seasons", "style_tags"] as const) {
      if (Array.isArray(body[key])) patch[key] = body[key].map(String).filter(Boolean);
    }
    if (body.category !== undefined) {
      if (!CATEGORIES.includes(body.category)) return bad("Unknown category.");
      patch.category = body.category;
    }
    if (body.formality !== undefined) {
      const f = Number(body.formality);
      if (!Number.isInteger(f) || f < 1 || f > 5) return bad("Formality must be 1-5.");
      patch.formality = f;
    }
    if (Object.keys(patch).length === 0) return bad("Nothing to update.");

    const { data, error } = await db().from("items").update(patch).eq("id", id).select().single();
    if (error) throw error;
    const [item] = await withImageUrls([data as Item]);
    return NextResponse.json({ item });
  } catch (err) {
    return errorResponse(err);
  }
}

/** Remove an item and its photo. */
export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const { data, error } = await db().from("items").delete().eq("id", id).select().single();
    if (error) throw error;
    await db().storage.from(BUCKET).remove([(data as Item).image_path]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}

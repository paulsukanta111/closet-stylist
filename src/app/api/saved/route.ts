import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { bad, errorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    const { data, error } = await db()
      .from("saved_outfits")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json({ saved: data });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const b = await req.json();
    if (typeof b.title !== "string" || !Array.isArray(b.item_ids)) return bad("Invalid outfit.");
    const { data, error } = await db()
      .from("saved_outfits")
      .insert({
        request: typeof b.request === "string" ? b.request : null,
        title: b.title,
        item_ids: b.item_ids.map(String),
        new_items: Array.isArray(b.new_items) ? b.new_items : [],
        explanation: b.explanation ?? null,
        styling_tips: b.styling_tips ?? null,
      })
      .select()
      .single();
    if (error) throw error;
    return NextResponse.json({ saved: data });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return bad("Missing id.");
    const { error } = await db().from("saved_outfits").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}

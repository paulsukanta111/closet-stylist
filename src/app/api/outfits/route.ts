import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { bad, errorResponse } from "@/lib/http";
import { styleOutfits } from "@/lib/stylist";
import type { Item } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Ask the stylist for outfits. Body: { occasion, weather?, vibe?, count? } */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const occasion = typeof body.occasion === "string" ? body.occasion.trim() : "";
    if (!occasion) return bad("Tell the stylist the occasion.");

    const { data, error } = await db()
      .from("items")
      .select("*")
      .order("created_at", { ascending: true }); // stable order keeps the prompt cache warm
    if (error) throw error;

    const result = await styleOutfits(data as Item[], {
      occasion: occasion.slice(0, 300),
      weather: typeof body.weather === "string" ? body.weather.slice(0, 200) : undefined,
      vibe: typeof body.vibe === "string" ? body.vibe.slice(0, 500) : undefined,
      count: Number(body.count) || 4,
    });
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}

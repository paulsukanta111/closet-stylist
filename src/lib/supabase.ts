import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const BUCKET = "clothes";

let client: SupabaseClient | null = null;

/** Server-side Supabase client using the service-role key (bypasses RLS). */
export function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  }
  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}

/** Adds a short-lived signed `image_url` to each row that has an `image_path`. */
export async function withImageUrls<T extends { image_path: string }>(
  rows: T[],
): Promise<(T & { image_url: string | null })[]> {
  if (rows.length === 0) return [];
  const { data, error } = await db()
    .storage.from(BUCKET)
    .createSignedUrls(
      rows.map((r) => r.image_path),
      60 * 60, // 1 hour
    );
  if (error) throw error;
  const byPath = new Map(data.map((d) => [d.path, d.signedUrl]));
  return rows.map((r) => ({ ...r, image_url: byPath.get(r.image_path) ?? null }));
}

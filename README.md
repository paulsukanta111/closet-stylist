# Closet Stylist

Upload photos of your clothes. Claude tags each item, then builds outfits from
your closet for any occasion and suggests new pieces worth buying.

**Stack:** Next.js 15 (App Router) · Tailwind · Supabase (Postgres + Storage) · Claude API (`claude-opus-5-6`)

## How it works

| Step | Where | What happens |
|---|---|---|
| Upload | `src/components/ClosetView.tsx` | The browser shrinks each photo to 1280 px JPEG and uploads it |
| Tag | `src/lib/stylist.ts` → `tagItem` | Claude looks at the photo and returns structured tags (category, colors, formality, seasons, style) |
| Store | `src/app/api/items/route.ts` | Photo goes to a private Supabase bucket, tags go to the `items` table |
| Style | `src/lib/stylist.ts` → `styleOutfits` | The closet is sent to Claude **as text** (not photos), with the occasion, weather and vibe. Claude returns outfits built from item IDs, plus "new" pieces and a shopping list |
| Save | `src/app/api/saved/route.ts` | Outfits you like go to `saved_outfits` |

Both Claude calls use structured outputs (Zod schemas), so the app always gets valid JSON.

## Setup

1. **Install**
   ```bash
   npm install
   ```
2. **Supabase:** create a free project at supabase.com. Open **SQL Editor**, paste
   `supabase/schema.sql` and run it. That creates the tables and the private `clothes` bucket.
3. **Environment:** copy `.env.example` to `.env.local` and fill in:
   - `ANTHROPIC_API_KEY` from https://platform.claude.com/settings/keys
   - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from Supabase → Project Settings → API
   - `APP_PASSWORD` (optional locally, **set it before deploying**)
4. **Run**
   ```bash
   npm run dev
   ```
   Open http://localhost:3000.

## Deploying (Vercel)

Import the repo in Vercel, add the same four environment variables, and deploy.
Set `APP_PASSWORD` so strangers can't see your closet or spend your Claude credits.

## Notes

- This is a single-user app: all data access happens on the server with the
  service-role key. To support multiple users, add Supabase Auth and a `user_id` column.
- `claude-opus-5-6` requires 30-day data retention on your Anthropic organization.
- If Claude declines a request, a server-side fallback model answers instead (`fallbacks: "default"`).
- Approximate cost: one Claude call per uploaded photo, one per "Style me".

## Ideas for next steps

- Background removal for cleaner closet photos
- Weather API → "what should I wear today?"
- Generated images of suggested new items
- Track what you wore, so the stylist avoids repeats

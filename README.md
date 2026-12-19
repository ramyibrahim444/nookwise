# Architectly — home finishing website (English / العربية)

A static React site (Vite + Tailwind) with two optional add-ons:
- an AI assistant endpoint (`functions/api/assistant.ts`), and
- accounts + shared data through a free Supabase project.

Without Supabase, everything visitors save stays in their own browser and the
site editor is open to everyone. With Supabase:
- Visitors can still use everything without an account; signing in saves their
  concept, rooms and checklist to their account and syncs across devices.
- Consultation requests go to one shared inbox that only admins can read.
- Only admins see the site editor, and their edits publish for every visitor.

## Planner features
- 15 finishing stages in trade order (inspection & design → partitions → electrical and plumbing
  first fix → door frames → plastering → waterproofing with a 48-hour flood test →
  ceilings → paint prep → floors & wall tiles → windows & doors → final paint →
  electrical finishing → plumbing, kitchen & gas → cleaning & handover).
- A 13-question choices questionnaire (apartment state, finishing level, floors,
  waterproofing, ceilings, paint, windows, toilet type, heater, AC, countertop)
  must be answered (or the recommended set accepted) before materials appear.
  A semi-finished flat skips plastering, door-frame and plumbing first-fix materials.
- Room types (living, bedroom, kitchen, bathroom, dining, corridor, balcony) each
  get their own 3D look and a starter layout. Furniture, kitchen and bathroom parts
  and appliances can be added, moved and turned; plumbing points, sockets, mixers
  and countertop length in the plan follow what is placed.
- A budget estimate (net area × 2026 per-m² planning range for the chosen level, plus
  10–15% contingency and a typical split by trade) shows after the questionnaire.
- Material quantities are planning estimates; confirm with a contractor.

## Run locally
    npm install
    npm run dev          # http://localhost:5173
    npm run build        # production files in dist/

## Publish for free

### Option A — Cloudflare Workers or Pages (recommended: free hosting + free AI)
Follow **DEPLOY-CLOUDFLARE.md** step by step. It includes how to turn on the AI
and a built-in check (`/api/assistant?test=1`) to confirm it works.

### Option B — Netlify, Vercel, GitHub Pages or any static host
Upload the `dist/` folder (or connect the repo with build `npm run build`,
output `dist`). The site works fully; the design guide uses its built-in
rule-based suggestions because there is no `/api/assistant` endpoint.

## Accounts and admin (Supabase, free tier)
1. Create a free project at supabase.com.
2. SQL Editor → paste and run `supabase/schema.sql` (tables + row-level security).
3. Project Settings → API: copy the Project URL and the `anon` public key.
4. In your host's build settings add the environment variables
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then rebuild.
   (The anon key is designed to be public; the security rules protect data.
   Never use the `service_role` key in the website.)
5. Authentication → URL Configuration: set the Site URL to your site address.
   Email confirmation is on by default — new users confirm by email, then sign in.
6. Sign up on your site, then make yourself an admin by running the last
   (commented) line of `supabase/schema.sql` with your email.

## AI provider choices (cheapest first)
The endpoint picks the first one that is configured:
1. **Cloudflare Workers AI**: `AI` binding, free daily allowance, no key
   (model `@cf/google/gemma-4-26b-a4b-it`, falling back to `@cf/meta/llama-3.1-8b-instruct-fast`).
2. **Groq**: set `GROQ_API_KEY`.
3. **Google Gemini**: set `GEMINI_API_KEY`.

Set keys as environment variables in your host's dashboard. Never put a key
in the website code. Free-tier limits and model names change; if a model is
retired, set `AI_MODEL`, `GROQ_MODEL` or `GEMINI_MODEL` in the host's settings, with no code change.

## What the AI does
- Every studio window has its own assistant (bottom corner) that answers about
  what's on screen, accepts photos and drawings, and offers one-click "Apply"
  changes with Undo: room layouts, room sizes from a photo, rooms from a floor
  plan, colours, and finishing choices.
- Realistic pictures of a room from the 3D view or a photo (see
  DEPLOY-CLOUDFLARE.md → Realistic pictures).

- Design guide chat: answers finishing questions using the visitor's rooms and
  concept, and can change wall/floor/accent colours or switch concepts.
- "Ask the assistant" on every plan step.
- Site editor → Pages → "Draft with AI" writes a page in the current language.
If the endpoint is missing or fails, the chat falls back to rule-based
suggestions and says so.

## Notes
- "Download PDF" opens the print dialog with only the plan; choose "Save as PDF".
- Without Supabase, the site editor is open to every visitor and changes only
  that visitor's browser — set up Supabase before relying on it as an admin area.

## Local brands, finishes and prices

Paint (Jotun, GLC, SCIB, Sipes), floor and wall tiles (Cleopatra, Royal, Gemma, Prima, Lecico, marble yards, HDF) and the brands offered for furniture, carpets, kitchens, sanitaryware, appliances and lighting live in `src/lib/nook-brands.ts`.
Edit `PROVIDERS` and `FINISHES` there to add a brand, a product line, a shade or to update a price (prices are rough 2026 guides in EGP; `price: null` shows "ask the store"). Rebuild and redeploy after editing.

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

## The studio in six steps
1. **Start** — one home, one plan: the home type (apartment, duplex, penthouse, villa, twin,
   town house, iVilla), the counts of bedrooms, bathrooms, floors, balconies and extras, the
   "Arrange the rooms" list and the floor plan on step 2 are always the same rooms. Choosing a
   type starts fresh with its usual rooms; changing a count or swapping two rooms (in the list or
   by tapping them on the drawn plan) updates the plan at once, with Undo. Once you have edited
   walls by hand (or read a drawing), counts ask whether to keep your walls (the room is added
   beside the plan, or its space joins the next room) or rebuild a tidy plan; swaps then keep
   your walls. Rooms added on the plan or in the 3D step are counted here too. Or upload the developer's
   plan: the rooms are read from the picture in the browser (no AI key needed), you confirm the
   overall width and the room types, and it becomes your plan with doors, windows and furniture.
   You can also measure from a room photo or video, or start from a blank page.
   Choose **Simple** (homeowner) or **Expert** (engineer) mode and an optional budget.
2. **Floor plan** — node-based walls (corners shared, angled walls allowed, sketch-to-walls,
   snapping and alignment guides), rooms that share walls, doors (hinged, sliding, arch, entrance)
   and windows (fixed / sliding / hinged, aluminium or uPVC profile) sized before you place them
   (narrowed to fit a short wall), columns by size, several floors.
   Expert mode adds **building changes**: walls to demolish, new walls and new openings, with
   quantities passed to the estimate.
3. **3D & interior design** — the whole home as a cut-away "dollhouse" (white walls, thick black wall
   tops, furniture seen from above) and a walk-through that keeps to free floor space (never
   through walls or furniture) with a recorded tour video. Each room opens on its **interior
   design** (tiles, ceramics, paint & floors from local brands), then furniture & appliances,
   size, design options & reset and measure-from-photo; every section folds, a section bar jumps
   to any of them and the 3D view has an "Interior design" shortcut. New pieces land on a free
   stretch of wall (or free floor) clear of furniture and doorways, and follow the pointer when
   dragged. Catalogue pictures and swatches are drawn in the browser as data: images, on-screen
   ones first.
4. **Estimate** — quantities from the plan with waste (ceramics 15%), boxes and bags rounded up,
   logistics/hidden costs (default 7%, 5–8%) per phase, labour separate from materials, budget
   comparison; Excel export. Experts and the admin can edit every constant and unit price
   (admin: Admin → Prices & constants, for everyone; experts: for their own project).
5. **Finishing steps** — 15 stages with check marks, materials and pros per step.
6. **Report & files** — an A4 PDF report (summary, plans, 3D pictures, purchase list, finishes),
   the Excel workbook and the walk-through video. On this static site "Download PDF" opens the
   print dialog: choose "Save as PDF".

## Shop price feeds (`/api/catalog`)
Admin → Prices & constants → Catalogue sources can read a shop's live list (a JSON feed or a
WooCommerce store such as the Cleopatra preset). Browsers can't read most shop sites directly,
so the site asks its own `/api/catalog?url=…`, which relays only allowed shop hosts and caches
them for 6 hours. Add more shops with the `CATALOG_HOSTS` variable (comma-separated host names)
in Cloudflare → Settings → Variables. Without the endpoint (other hosts), feeds are fetched
directly where the shop allows it, else the last saved list or the built-in prices are used.
The Cleopatra feed could not be tested from the build environment; check it with "Test" in Admin.

## Planner features
- 15 finishing stages in trade order (inspection & design → partitions → electrical and plumbing
  first fix → door frames → plastering → waterproofing with a 48-hour flood test →
  ceilings → paint prep → floors & wall tiles → windows & doors → final paint →
  electrical finishing → plumbing, kitchen & gas → cleaning & handover).
- A 13-question choices questionnaire (apartment state, finishing level, floors,
  waterproofing, ceilings, paint, windows, toilet type, heater, AC, countertop)
  must be answered (or the recommended set accepted) before materials appear.
  A semi-finished flat skips plastering, door-frame and plumbing first-fix materials.
- Room types (living, bedroom, kitchen, bathroom, dining, corridor, balcony, garden,
  roof terrace, stairs, elevator, laundry, maid's room, dressing room, storage) each
  get their own 3D look and a starter layout. Furniture, kitchen and bathroom parts
  and appliances can be added, moved and turned; plumbing points, sockets, mixers
  and countertop length in the plan follow what is placed.
- A budget estimate (net area × 2026 per-m² planning range for the chosen level, plus
  10–15% contingency and a typical split by trade) shows after the questionnaire.
- Material quantities are planning estimates; confirm with your finishing office or workers.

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

## Layout on phones, tablets and computers

The site is split into tabs: Home, Design ideas, Rooms & 3D, Finishing plan,
Services, plus Help, admin-made pages, Account and Admin. On phones and tablets
the tabs sit in a bottom bar (with "More" for the rest); on computers they sit
in the header. The layout is measured again whenever the window is resized or
the phone is rotated: the 3D stage and walk-through heights, the bottom bar and
the AI panel (full screen on phones) adjust at once. Each tab has its own
address (for example `/#/services`), so the browser back button works.

## Services marketplace

- **Categories and services** (skilled workers, engineers & designers, design &
  consultancy offices, finishing offices (مكاتب التشطيب), shops & suppliers) are
  managed in **Admin → Services**: add,
  rename (English and Arabic), reorder, switch off or delete them, and choose
  which finishing-plan steps and room-studio sections show each service.
- Those links appear where they are relevant: each plan step ("Hire for this
  step"), each surface in Finishes (paint, floor, wall tiles), each furniture
  group, Design ideas and the Rooms studio.
- **Homeowner accounts**: name, contact, governorate, home type, size and state.
  They request quotes (or "get quotes from the top 3"), accept quotes, track
  requests and rate providers after the job.
- **Provider accounts**: business name, type, core service, other services they
  deliver or bundle, governorates served, address, pricing (per m², point, day,
  visit, item, fixed or on quotation), payment methods, years, team size,
  licence, WhatsApp, website, a gallery of up to 9 photos and priced bundles.
  They receive requests, send quotes, start and complete jobs, rate customers
  and reply publicly to reviews. A completeness meter shows what's missing.
- **Ratings go both ways**: homeowners rate providers (overall plus quality,
  punctuality, value, communication, tidiness) and providers rate homeowners
  (clear requirements, payment, respect). Only parties of a completed job can
  rate. Providers see a requester's rating before quoting.
- **Admin** can verify, feature or suspend providers, hide or delete reviews,
  delete members and requests, and remove or restore the sample listings.
- **Demo data and test accounts** (Admin → Test accounts): demo providers,
  homeowners, requests, quotes, messages and notifications so every screen has
  something to try. Every demo account signs in with the password `Demo1234`
  (emails like `fannan@demo.architectly.app`), or an admin uses **View as** to
  see the portal as that account. Demo sessions stay on the device: nothing is
  saved to the database or sent. Untick **Show demo data** before going live.
- **Portal-only contact**: an account is needed to request quotes or book
  visits. Phone numbers and emails are never shown to the other side; requests,
  quotes, visits and messages stay on the portal. With Supabase, contact details
  are kept in a private record only the member and admins can read.

## Notifications (in the app, email, WhatsApp, SMS)

- Every request, visit, quote, offer, message, status change and review creates
  a notification (header bell). Members choose extra channels (email, WhatsApp,
  SMS) and which kinds of update they want in **Account → Settings** (also asked
  at sign-up). Providers get alerts for new open requests that match their
  services and areas.
- Admins switch channels on or off for everyone, edit the message templates
  (English and Arabic) and see the outbox with each channel's status in
  **Admin → Notifications**.
- Without the keys below, email/WhatsApp/SMS are recorded as "simulated" and the
  in-app notification still arrives. To really send them, add these in
  Cloudflare → your Worker → Settings → Variables and Secrets, then redeploy:
  - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (Supabase → Project Settings →
    API; keep the service key as a **Secret**, never in the site's code).
  - Email: `RESEND_API_KEY` and `NOTIFY_FROM` (for example
    `Architectly <alerts@yourdomain.com>`; resend.com has a free monthly
    allowance once your domain is verified).
  - SMS and WhatsApp: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`,
    `TWILIO_SMS_FROM`, `TWILIO_WHATSAPP_FROM` (twilio.com, pay per message).
    WhatsApp messages that start a conversation must use templates approved by
    Meta; Twilio's WhatsApp sandbox works for testing.
  - Optional `SITE_URL` for the link in messages.
- The Worker (`/api/notify`) only sends when the sender is signed in and shares
  the job, offer, request or review with the recipient, and it re-checks the
  recipient's own channel choices. `GET /api/notify` shows which channels are set up.
- After updating, run `supabase/schema.sql` again in the Supabase SQL editor (it is
  safe to re-run) to add notifications, private contact details, the product
  catalogue and site settings.

## Room design: catalogue, types, sizes, options and starting points

- **Starting points**: Apartment, Penthouse, Villa, Twin house, Town house or
  iVilla set the usual rooms and floors (garden, roof terrace, internal stairs,
  elevator, maid's room, laundry, dressing room); everything stays editable.
  Admins change the defaults in **Admin → Home & layout**. A new visitor starts
  with two bedrooms, a kitchen and a bathroom.
- **Floors**: rooms have a floor (ground, first, second, roof level). The plan
  has floor tabs; the walk-through, guided tour and video climb between floors
  through the stairs or elevator.
- **Merchant catalogue** ("Browse the catalogue"): hundreds of products from
  local merchants by section (furniture, kitchens, appliances, sanitaryware,
  lighting, carpets, paint, floors, wall tiles, garden & outdoor, stairs,
  elevators) with 3D pictures, colours, sizes and rough guide prices. Picking a
  product updates the room, the walk-through and the video. Product names are
  each merchant's typical ranges — confirm the exact model and price in the
  showroom. Admins add merchants and products (with real photos), and hide any
  built-in product, in **Admin → Catalogue**.
- **Item details**: select an item to choose its type (for example electric
  storage, instant or gas water heater; freestanding or built-in cooker;
  floor-standing or wall-hung toilet with an in-wall cistern; exposed or
  concealed mixers), a standard size or your own size, a colour and a brand.
  The plan's quantities follow (gas points, concealed frames and mixer bodies).
- **Design options and home views**: save several options per room, switch,
  rename, copy or delete them, and save whole-home views that pick one option
  per room. Reset item details, the layout, the finishes or the whole room.

### Availability, site visits, open requests and offers

- **Provider calendar** (Account → Calendar): working hours per weekday (Egyptian
  default Saturday–Thursday 9:00–17:00, Friday off), site-visit length, gap
  between visits, minimum notice, visit fee, automatic confirmation, how many
  jobs the team can run on the same day, how far ahead to show availability,
  time off and one-off extra hours. Accepted jobs and visits fill the calendar
  automatically.
- **Search by availability**: Services → "Available on" date and the
  "Earliest available" sort; every card shows the provider's next free day.
- **Site visits**: a provider's profile shows a month calendar with free time
  slots; homeowners (or guests) book a visit, and the provider confirms,
  suggests another time or declines.
- **Open requests**: homeowners post a job once (a 5-step form with each
  service's own scope questions, rooms and size, finishing level, who supplies
  materials, place, dates and flexibility, budget, offer deadline, maximum
  offers, verified-only) and receive offers from several providers.
- **Find work** (providers): open requests filtered by their services, areas
  and free dates. Contact details stay hidden until the homeowner hires.
- **Quotations and offers**: itemised lines (labour, materials, other),
  discount, VAT (not registered / add 14% / included), materials, start date,
  working days, site visit first, payment schedule that must add up to 100%,
  warranty, validity date, notes, exclusions and attached past work. Providers
  can save quote templates and reuse them. Quotations open as a document that
  can be saved as PDF.
- **Compare and hire**: homeowners sort offers by price, rating or start date,
  see "lowest price / best rated / earliest start" badges, switch to a table,
  download the comparison as Excel, ask each provider questions, shortlist,
  decline or hire. Hiring books the dates in the provider's calendar, shares
  the homeowner's contact with that provider and declines the other offers.
- **Admin** can edit each service's request questions (number, choice, text or
  yes/no, required or not) and close or delete open requests.

**Where the data lives.** Without Supabase, accounts and requests are kept in
each visitor's browser (good for a demo; other visitors don't see them). With
Supabase, run the updated `supabase/schema.sql` again (it is safe to re-run): it
adds the `market_records` table with row-level security so that providers'
profiles and reviews are public, a homeowner's contact details are visible only
to providers they sent a request to or hired, direct requests are visible only
to the two parties, open requests are visible to signed-in providers while they
take offers, each offer is visible only to its provider and the homeowner (others
see only the number of offers), offers are refused after the deadline, above the
maximum, for services the provider doesn't list or from unverified providers on
"verified only" requests, and members cannot verify or feature themselves.

## Local brands, finishes and prices

Paint (Jotun, GLC, SCIB, Sipes), floor and wall tiles (Cleopatra, Royal, Gemma, Prima, Lecico, marble yards, HDF) and the brands offered for furniture, carpets, kitchens, sanitaryware, appliances and lighting live in `src/lib/nook-brands.ts`.
Edit `PROVIDERS` and `FINISHES` there to add a brand, a product line, a shade or to update a price (prices are rough 2026 guides in EGP; `price: null` shows "ask the store"). Rebuild and redeploy after editing.

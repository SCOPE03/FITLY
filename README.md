# FiTLY — AI wardrobe & personal stylist

FiTLY turns the clothes you already own into complete, scored outfits. Upload your wardrobe, let AI
read each piece, then ask for looks by occasion, style, season or weather. Every outfit references
real items from your wardrobe — FiTLY never invents clothes.

## Architecture

| Layer | Where | What it does |
| --- | --- | --- |
| Web app (Next.js 15, App Router, TypeScript, Tailwind CSS v4, Framer Motion) | `web/` | All 16 pages, auth, API routes, outfit scoring engine, weather, insights |
| AI service (Python, FastAPI) | `services/ai/` | Local CV colour analysis; Gemini vision recognition, conversational stylist and virtual try-on when `GEMINI_API_KEY` is set |
| Image processor (Rust, Axum) | `services/processor/` | Validates, resizes, strips metadata, encodes WebP previews/thumbnails, extracts palettes and dHash fingerprints |
| Database | `web/src/lib/db.ts` (runtime) · `supabase/migrations/0001_init.sql` (Supabase PostgreSQL + RLS) | Local SQLite for zero-config run; production schema with RLS, constraints, indexes and private Storage policies |

Data flow for an upload: Next.js validates the file → **Rust** (if running, else sharp) builds the
WebP preview/thumbnail, palette and content hash → duplicate check → **Python** analyses it
(local palette; Gemini Vision for category, colour, pattern, material, style, season, warmth,
formality, fit when configured) → metadata is stored once and reused. Expensive AI is never called
for scoring, colour harmony or outfit search.

Outfit scoring (TypeScript, `web/src/lib/styling/engine.ts`): colour coordination 30%, style
consistency 20%, occasion fit 20%, weather & season 15%, proportions 10%, personal preference 5%.
Every candidate is built from the user's own items only; recently worn/suggested combinations are
skipped.

## Run locally

```bash
# 1. Web app (Next.js, port 3000)
cd web
cp ../.env.example .env.local        # adjust if needed
npm install                           # dependencies from package-lock.json
npm run build && npm run start        # or: npm run dev

# 2. AI service (FastAPI, port 8000)
cd services/ai
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000

# 3. Rust image processor (Axum, port 8080)
cd services/processor
cargo build                           # or: cargo build --release
./target/debug/fitly-processor
```

`web/.env.local` used by the running app:

```
AI_SERVICE_URL=http://127.0.0.1:8000
RUST_PROCESSOR_URL=http://127.0.0.1:8080
FITLY_DATA_DIR=./data
AI_DAILY_LIMIT=100
# Public origin, only needed behind a reverse proxy or preview tunnel that rewrites Host
APP_ORIGIN=https://your-public-host
```

Optional integrations (see `docs/INTEGRATIONS.md`): `GEMINI_API_KEY`, `RESEND_API_KEY`, Supabase keys.

## Pages

Landing · Sign up / Log in / Forgot & reset password · Today (dashboard) · My Wardrobe · Add Clothing ·
Clothing Details · AI Stylist · Outfit Generator · Outfit Results · Outfit Details · Style Wall
(community) · Virtual Try-On · Saved Outfits & collections · Outfit History · Outfit Calendar ·
Fashion Profile · Settings.

## Feature map

- **Wardrobe**: multi-upload, drag & drop, mobile camera, duplicate detection (dHash), automatic
  palette/metadata, manual correction of every field, search, category filters, favourites, sort,
  pair suggestions, delete with image cleanup.
- **AI recognition**: Gemini Vision via FastAPI when `GEMINI_API_KEY` is set; otherwise transparent
  local colour analysis and category priors (always labelled in the UI).
- **Outfit generator**: style, occasion, season, preferred colours, anchor piece, 1–6 outfits,
  ranked with full score breakdown and plain-language reasons.
- **Stylist**: natural requests (“what should I wear today”, “build around my black jacket”,
  “five winter outfits”, “something different from my usual style”). Gemini answers only with
  wardrobe IDs that are validated server-side; without a key a transparent rule-based stylist handles
  every request. Missing items are stated plainly, never faked.
- **Visualisation**: Mode A composes real photos (designs untouched); Mode B generates an AI model
  preview, clearly labelled, and shows the exact missing integration when unavailable.
- **Weather**: Open-Meteo (no key) for city or browser geolocation, cached 30 minutes; drives warmth,
  layering, rain and footwear scoring.
- **Style Wall (community)**: share any outfit from your own wardrobe with a caption and optional
  style/occasion tags; members like and comment on shared looks. Shared looks use a dedicated image
  route that only exposes photos of items in a shared post. Only the owner can edit or remove a post;
  only the author can delete a comment.
- **Daily & planning**: daily recommendation, weekly calendar, wear history, feedback learning.
- **Insights**: category mix, colour mix, most/least worn, missing essentials, separate shopping ideas.
- **Security**: scrypt password hashing, HTTP-only session cookies, same-origin checks on mutations,
  Zod validation, per-route rate limits, ownership checks on every query and image, upload size/type
  limits, metadata stripping, no secrets in client code.

## Development checks performed

Production build (`next build`), TypeScript typecheck, and end-to-end API workflows against the
running build: signup/login/logout, password reset, uploads through the Rust processor, duplicate and
bad-file handling, item edit/delete, search, outfit generation, feedback, save, mark worn, history,
daily refresh, stylist intents, weather, calendar, collections, try-on unavailability response, rate
limits, cross-origin rejection and cross-user isolation.

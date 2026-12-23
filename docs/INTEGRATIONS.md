# FiTLY integration status

This file records exactly what is connected in this environment and what needs credentials.

## Connected and working now

| Service | Status | Notes |
| --- | --- | --- |
| Next.js web app + API | Running | `web/` on port 3000, production build |
| Python AI service (FastAPI) | Running | `services/ai` on port 8000; local CV colour analysis, `/health`, `/analyze` |
| Rust image processor (Axum) | Running | `services/processor` on port 8080; `/process` used by uploads when `RUST_PROCESSOR_URL` is set |
| Weather (Open-Meteo) | Working | No API key. Geocoding + current/daily forecast, cached 30 min |
| Local database | Working | SQLite at `web/data/fitly.db` via `node:sqlite`; mirrors the Supabase schema |
| Local image storage | Working | `web/data/uploads/<userId>/…`, served only to the owner |

## Not connected (credentials required)

| Integration | Missing piece | Behaviour without it |
| --- | --- | --- |
| **Supabase PostgreSQL + Auth + Storage** | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | FiTLY runs on SQLite with its own session auth and local storage. The production schema with RLS, indexes, constraints and Storage policies is in `supabase/migrations/0001_init.sql` and is not applied or tested against a live Supabase project. An adapter layer to swap the repository/auth/storage implementations is still to be written. |
| **Gemini Vision (clothing recognition)** | `GEMINI_API_KEY` on the Python service | Colour is extracted locally; category comes from the upload form or defaults to “Other”, and style/season/warmth/formality use documented category priors. The UI labels each item as “Local colour” / “Estimated” and lets you correct every field. No fake AI result is produced. |
| **Gemini stylist** | `GEMINI_API_KEY` | The rule-based stylist answers using the real scoring engine and says so (“Rule-based” badge). Requests to missing items are answered honestly. |
| **Gemini image model (virtual try-on Mode B)** | `GEMINI_API_KEY` with access to `GEMINI_IMAGE_MODEL` (default `gemini-2.5-flash-image`) | Mode B is disabled with a clear message; Mode A (real clothing composition) still works. |
| **Resend email (password recovery delivery)** | `RESEND_API_KEY`, `RESEND_FROM` | The reset link is generated and shown on screen, marked as “email not connected”. The link is single-use and expires in one hour. |

## How to enable Gemini

1. Get an API key for the Gemini API.
2. Export it where the Python service runs (never commit it):

   ```bash
   export GEMINI_API_KEY=...            # services/ai environment
   export GEMINI_VISION_MODEL=gemini-2.5-flash
   export GEMINI_CHAT_MODEL=gemini-2.5-flash
   export GEMINI_IMAGE_MODEL=gemini-2.5-flash-image
   ```

3. Restart the FastAPI service. Check `GET http://127.0.0.1:8000/health` → `"ai_configured": true`.
4. Settings → “What is connected” updates automatically.

What Gemini does in FiTLY:
- `POST /analyze`: structured JSON recognition (category, name, colour, secondary colours, pattern,
  material when visible, 1–3 styles, seasons, warmth 1–5, formality 1–5, fit, description, matching
  tip, confidence). Stored once at upload; never called again for that item.
- `POST /stylist`: answers with outfit IDs chosen only from the provided wardrobe. Next.js rejects
  any unknown ID before an outfit is shown, then recomputes the score with its own engine.
- `POST /tryon`: image generation from up to five garment photos and a model preset. Always
  labelled “AI-generated preview”.

Cost controls: daily per-user Gemini call limit (`AI_DAILY_LIMIT`, default 100), call/token/cost
estimates stored in `ai_usage`, 30-minute weather cache, upload-once analysis, no AI calls for
scoring or matching, rate limits on every AI route.

## How to switch to Supabase (next engineering step)

1. Create a Supabase project and apply `supabase/migrations/0001_init.sql` (`supabase db push` or
   SQL editor). It creates tables, constraints, indexes, RLS policies (users can only touch rows
   where `user_id = auth.uid()`) and a private `wardrobe` Storage bucket with owner-only policies.
2. Implement a repository adapter (same function surface as `web/src/lib/repo.ts`) using
   `@supabase/supabase-js` with the user's access token, so RLS is enforced per request.
3. Swap the auth helpers in `web/src/lib/auth.ts` for Supabase Auth (same cookie/session contract),
   and replace `web/src/lib/image.ts` file writes with Storage uploads under `<userId>/…`.
4. Remove the SQLite fallback or keep it for local development.

The current app was not switched because no Supabase project credentials are available in this
environment, and shipping an untested auth/storage swap would risk the working workflows.

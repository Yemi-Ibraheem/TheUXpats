# Supabase setup for UXpats

The Vercel API stores the site content, Mastermind state, and reset-password state as JSONB rows in `public.app_data`.

1. Create a Supabase project (or create it through Vercel Marketplace → Storage → Supabase).
2. In Supabase SQL Editor, run [`supabase/schema.sql`](supabase/schema.sql) once.
3. Connect the project to the Vercel project serving `www.theuxpats.com`, or add these Production environment variables in Vercel → Settings → Environment Variables:
   - `SUPABASE_URL`: Supabase project URL.
   - `SUPABASE_SECRET_KEY`: server-side secret key. If the project only exposes legacy keys, use `SUPABASE_SERVICE_ROLE_KEY` instead. Never use a publishable/anon key here.
   - `ADMIN_PASSWORD`: the initial admin password. It is used until the first successful reset.
   - `ADMIN_EMAIL`: private reset recipient.
   - `RESEND_API_KEY`: Resend API key.
   - `RESET_EMAIL_FROM`: sender on a verified Resend domain.
   - `PUBLIC_SITE_URL`: optional; defaults to `https://www.theuxpats.com`.
4. Redeploy Production after setting variables.

On first request, the APIs seed `content` and `mastermind` from the repository defaults. Password reset writes a one-time token hash to `mastermind_auth`. The local `.mastermind.local.json` snapshot can be imported later if you want that saved state instead of the code defaults.

For local development, `server.js` continues to use its ignored local JSON fallback when MongoDB is unavailable. Set the Supabase variables and use the deployed API to work against hosted Supabase; local fallback edits are not automatically synchronized.

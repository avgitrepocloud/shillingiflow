# SHILLINGITRACK

Personal and business money tracker. React (TanStack Start) on Cloudflare Workers, with Supabase for the database and sign-in.

## How updates go live
Commit to `main`. Cloudflare builds (`npm run build`) and deploys automatically.

## Settings
- `.env`: Supabase address and publishable key (both public).
- Cloudflare secrets: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Never commit the secret key.

## Database
`supabase/migrations` and `drizzle/migrations` hold the earlier schema history. Later changes were run in the Supabase SQL Editor and are saved in `database/`.

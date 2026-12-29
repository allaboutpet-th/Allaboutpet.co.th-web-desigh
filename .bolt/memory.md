# Project memory

## Product intent & audience

- App has two domains in one Supabase backend: a spin/prize wheel feature (`spin_*` tables) and a shop/e-commerce feature (`shop_*` tables), including member accounts.
- Shop members authenticate (dedicated member auth tables: passwords, social login, LINE, sessions, pending, rate limiting); all credentials belong only in secure storage (Supabase env/config), never in code or memory.

## Brand personality & voice

- Not yet inferred.

## Visual design & UX direction

- Not yet inferred.

## Decisions, constraints & rationale

- Supabase is the sole backend; the client fails visibly when unreachable.
- Schema fully migrated: 14 SQL files in `supabase/migrations` applied in filename order; no pending changes.
- Live database (project `raavloowfyaskgdtujki`, URL from `.env`) has 26 `public` tables with RLS enabled on all; mostly empty except seed data (spin_settings, spin_branches, spin_prizes, spin_staff, shop_prices, spin_branch_line, spin_point_qr).
- `v5/js/spinConfig.js` hardcodes a different Supabase project URL; `.env` is authoritative.
- User constraints: do not modify code, do not publish, no showing keys; infrastructure/db/deploy tasks only.
- There is an edge function `supabase/functions/db-proxy/index.ts`; user wants it deployed with JWT verification off (`verify_jwt = false`).
- Workspace is not a git repository / has no GitHub remote — `git pull` is impossible; Bolt's Version History is the only version source.
- Deploying edge functions requires a `supabase/config.toml` with a `[functions.db-proxy]` table; a minimal config with `verify_jwt = false` was added (tooling requirement, not a code change).
- Platform deploy tool is stuck: repeatedly reports "no edge functions changed" while `list_edge_functions` shows nothing deployed — stale platform state; retry next turn once state refreshes.

## Open questions & assumptions

- Is egress quota exhausted still blocking Supabase requests? Recheck whether billing plan upgrade / spend-cap removal has lifted it.
- Whether the db-proxy deploy succeeded on retry (attempt next turn).
- Why the user wants JWT verification disabled on db-proxy (assumed intentional for their infra workflow).
- Product features beyond spin + shop, brand, and visual design remain unknown — infer as more context arrives.
`
# Project memory

## Product intent & audience

- App has two domains in one Supabase backend: a spin/prize wheel feature (`spin_*` tables) and a shop/e-commerce feature (`shop_*` tables), including member accounts.
- Shop members authenticate (dedicated member auth tables: passwords, social login, LINE, sessions, pending, rate limiting); all credentials belong only in secure storage (Supabase env/config), never in code or memory.
- A Vercel-hosted website server calls shop member/LINE functions server-side via a database gate function (`public.svc`), since the service_role key is not available to it.

## Brand personality & voice

- Not yet inferred.

## Visual design & UX direction

- Not yet inferred.

## Decisions, constraints & rationale

- Supabase is the sole backend; the client fails visibly when unreachable.
- Schema fully migrated; live database (project `raavloowfyaskgdtujki`, URL from `.env`) has 26 `public` tables with RLS enabled on all; mostly empty except seed data (spin_settings, spin_branches, spin_prizes, spin_staff, shop_prices, spin_branch_line, spin_point_qr).
- `v5/js/spinConfig.js` hardcodes a different Supabase project URL; `.env` is authoritative.
- User constraints: do not modify code, do not publish, no showing keys; infrastructure/db/deploy tasks only.
- `public.svc(text, jsonb)` gate function added as a migration: SECURITY DEFINER, authenticates callers via sha256 fingerprint of a long `x-proxy-key` header (fingerprint stored in SQL; the actual key is secret — never store or display it). Whitelists 13 shop member/LINE functions, uses named args with declared-type casts, execute granted to `anon`, revoked from `public`.
- There is an edge function `supabase/functions/db-proxy/index.ts`; user wants it deployed with JWT verification off (`verify_jwt = false`), plus a minimal `supabase/config.toml` with `[functions.db-proxy]` (tooling requirement, not a code change).
- Workspace is not a git repository / has no GitHub remote — `git pull` is impossible; Bolt's Version History is the only version source.
- Platform deploy tool was stuck reporting "no edge functions changed" while nothing was deployed — stale platform state; retry deploy next turn.

## Open questions & assumptions

- Is egress quota exhausted still blocking Supabase requests? Recheck whether billing plan upgrade / spend-cap removal has lifted it.
- Whether the db-proxy deploy succeeded on retry (attempt next turn).
- Why the user wants JWT verification disabled on db-proxy (assumed intentional for their infra workflow); the `x-proxy-key` shared secret presumably pairs db-proxy with `svc`.
- How/where Vercel injects the proxy key at runtime (assumed env var in Vercel).
- Product features beyond spin + shop, brand, and visual design remain unknown — infer as more context arrives.
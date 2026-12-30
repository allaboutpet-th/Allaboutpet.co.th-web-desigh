# Project memory

## Product intent & audience

- App has two domains in one Supabase backend: a spin/prize wheel feature (`spin_*` tables) and a shop/e-commerce feature (`shop_*` tables), including member accounts.
- Shop members authenticate (dedicated member auth tables: passwords, social login, LINE, sessions, pending, rate limiting); all credentials belong only in secure storage (Supabase env/config), never in code or memory.
- A Vercel-hosted website server calls shop member/LINE functions server-side via a database gate function (`public.svc`), since the service_role key is not available to it.
- An external process (likely Vercel server) also performs data backup/export against the same database, via the new `backup_export` gate function.

## Brand personality & voice

- Not yet inferred.

## Visual design & UX direction

- Not yet inferred.

## Decisions, constraints & rationale

- Supabase is the sole backend; the client fails visibly when unreachable.
- Schema fully migrated; live database (project `raavloowfyaskgdtujki`, URL from `.env`) has 26 `public` tables with RLS enabled on all; mostly empty except seed data (spin_settings, spin_branches, spin_prizes, spin_staff, shop_prices, spin_branch_line, spin_point_qr) plus an `aap_archive` table (recently added, paged via backup export).
- `v5/js/spinConfig.js` hardcodes a different Supabase project URL; `.env` is authoritative.
- User constraints: do not modify code, do not publish, no showing keys; infrastructure/db/deploy tasks only.
- `public.svc(text, jsonb)` gate function: SECURITY DEFINER, authenticates callers via sha256 fingerprint of a long `x-proxy-key` header (fingerprint stored in SQL; the actual key is secret — never store or display it). Whitelists 13 shop member/LINE functions, uses named args with declared-type casts, execute granted to `anon`, revoked from `public`.
- New `public.backup_export(text, int)` migration: SECURITY DEFINER, header-key gated the same way (`x-backup-key`, sha256 fingerprint stored; actual key secret). Two modes: `p_part='archive'` pages `aap_archive` 500 rows at a time; otherwise full JSON export of all `shop_*`/`spin_*` tables except transient/session tables (shop_auth_rate, shop_member_pending, shop_member_sessions, spin_sessions, spin_login_fails). Execute granted to `anon`, revoked from `public` — consistent with the `svc` gate pattern.
- Edge function `supabase/functions/db-proxy/index.ts` to be deployed with `verify_jwt = false`; minimal `supabase/config.toml` with `[functions.db-proxy]` (tooling requirement, not a code change).
- Workspace is not a git repository / no GitHub remote — Bolt Version History is the only version source.
- Platform deploy tool was stuck reporting "no edge functions changed" while nothing was deployed — stale platform state; retry deploy next turn.

## Open questions & assumptions

- Is egress quota exhaustion still blocking Supabase requests? Recheck whether billing plan upgrade / spend-cap removal has lifted it.
- Whether the db-proxy deploy succeeded on retry (attempt next turn).
- Why the user wants JWT verification disabled on db-proxy (assumed intentional for their infra workflow); the `x-proxy-key` shared secret presumably pairs db-proxy with `svc`.
- How/where Vercel injects the proxy/backup keys at runtime (assumed env vars in Vercel); how the backup consumer ingests the JSON exports.
- What `aap_archive` contains and its relation to shop/spin features.
- Product features beyond spin + shop, brand, and visual design remain unknown — infer as more context arrives.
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
- Schema fully migrated: 14 SQL files in `supabase/migrations` (first `spin1212`, last `member_auth`) applied in filename order; no pending changes.
- Live database (project `raavloowfyaskgdtujki`, URL from `.env`) has 26 `public` tables with RLS enabled on all; mostly empty except seed data (spin_settings, spin_branches, spin_prizes, spin_staff, shop_prices, spin_branch_line, spin_point_qr).
- `v5/js/spinConfig.js` hardcodes a different Supabase project URL; `.env` is authoritative.
- User constraints observed: do not modify code, do not publish, do not show keys; infrastructure/db tasks only.

## Open questions & assumptions

- Supabase egress quota exhausted — requests blocked until plan upgrade or spend-cap removal in the Supabase billing dashboard; app cannot fetch data until resolved. Recheck next turn whether lifted.
- Product features beyond spin + shop, brand, and visual design remain unknown — infer as more context arrives.
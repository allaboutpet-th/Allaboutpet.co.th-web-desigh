# Project memory

## Product intent & audience

- Project uses Supabase as its backend; app data flows through Supabase (client fails visibly when the backend is unreachable).

## Brand personality & voice

- Not yet inferred.

## Visual design & UX direction

- Not yet inferred.

## Decisions, constraints & rationale

- Supabase database is provisioned and fully migrated: all 14 SQL files in `supabase/migrations` (first: `spin1212`, last: `member_auth`) are applied in filename order; no schema changes pending.
- Migration `member_auth` implies member authentication is part of the schema; auth requirements exist and credentials must live only in secure storage (Supabase client env/config), never in code or memory.
- User constraints observed: do not modify code, do not publish; infrastructure/db tasks only.

## Open questions & assumptions

- Supabase project hit its egress quota; requests are blocked until plan is upgraded or spend caps are removed in the Supabase billing dashboard. App cannot fetch data until resolved. Recheck on next turn whether quota is lifted.
- Product features, brand, and visual design remain unknown — infer as more context arrives.
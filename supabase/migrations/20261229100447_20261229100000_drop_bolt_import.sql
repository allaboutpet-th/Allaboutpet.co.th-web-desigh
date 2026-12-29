/*
# Remove bolt_import helper function

1. What this does
- Drops the one-time data-import function `public.bolt_import(text, text, jsonb)` that was added earlier
  (migration 20261229000000_bolt_import.sql) for the one-off data move.
- No tables, columns, rows, or policies are touched.

2. Security
- Removes the function along with its `anon` execute grant, so the token-gated import path no longer exists.
*/

drop function public.bolt_import(text, text, jsonb);

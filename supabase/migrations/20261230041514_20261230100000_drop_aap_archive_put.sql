/*
# Remove aap_archive_put helper function

1. What this does
- Drops the token-gated archive writer function `public.aap_archive_put(text, text, jsonb)`
  that was added in migration 20261230000001_aap_archive.sql.
- The `public.aap_archive` table and any rows already archived are kept untouched.

2. Security
- Removes the function and its `anon` execute grant; the token-gated write path no longer exists.
*/

drop function public.aap_archive_put(text, text, jsonb);

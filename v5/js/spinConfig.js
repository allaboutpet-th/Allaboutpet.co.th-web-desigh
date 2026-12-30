/* ---------- where the 12.12 wheel keeps its data ----------
   Leave `key` empty and everything stays in this browser (demo / one device per branch).
   Fill in the project's PUBLISHABLE key (Supabase → Project Settings → API Keys → "Publishable key", starts with
   sb_publishable_) after running supabase/migrations/…_spin1212.sql, and every page and desk shares one database.
   NEVER put the secret key (sb_secret_…) or the service_role key here: this file is sent to every visitor. */
export const SUPABASE = {
  url: 'https://raavloowfyaskgdtujki.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJhYXZsb293Znlhc2tnZHR1amtpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg1MDUxMzAsImV4cCI6MjExNDA4MTEzMH0.xBFooq3tdamEVjFa0p4C9ZWKvBTgQxMI6x7YvYuM0-0',
};

/* The Cloudflare copy used only while Supabase is over quota (cloudflare/README.md). Empty = no backup. */
export const FALLBACK = 'https://aap-fallback.allaboutpet.workers.dev';

/* Emergency switch for when Supabase is down (e.g. its quota ran out): true = the 12.12 wheel runs in browser-only mode
   on each branch's desk device (#desk), like the demo, while the rest of the site keeps using Supabase. Customers can't
   spin online in this mode (nothing could stop repeat spins). Set back to false once Supabase answers again; records
   made meanwhile stay on each desk device (export them from the desk's backup button). */
export const SPIN_OFFLINE = true;

/* LINE OA point cards for browser-only mode. With Supabase on, the links come from the spin_point_qr table instead,
   and staff only get one for a points spin that is still waiting. */
export const LOCAL_QR = {
  1: 'https://liff.line.me/1654883656-XqwKRkd4?aid=514zlsyy&cid=E044A6865F1176AB851F79489F0BD378',
  2: 'https://liff.line.me/1654883656-XqwKRkd4?aid=514zlsyy&cid=E044A6865F1176AB39754B4229451332',
  3: 'https://liff.line.me/1654883656-XqwKRkd4?aid=514zlsyy&cid=B2FE83FF5038A0099953B20AD2F253CE',
  4: 'https://liff.line.me/1654883656-XqwKRkd4?aid=514zlsyy&cid=B2FE83FF5038A0096B82B6B200DE04E9',
};

/* LINE OA add-friend link. Shown as a QR on the staff screen after a points scan (step 2: send the receipt slip in the chat
   for extra points), and any time from the desk for customers who are not members yet. Scanning opens the OA in LINE. */
export const LINE_OA = { url: 'https://line.me/R/ti/p/@514zlsyy', id: '@514zlsyy' };

/* Chula reward cards used when the desk runs without Supabase. */
export const LOCAL_CHULA_LINE = { oa: '@378vocgx', q: ["https://liff.line.me/1654883656-XqwKRkd4/?searchId=378vocgx&shopcardProgramId=01HG807FZ37YNAE4H203WJYC82&printablePointId=EC025A9B683CF61B6554B1060DBF4AAE","https://liff.line.me/1654883656-XqwKRkd4/?searchId=378vocgx&shopcardProgramId=01HG807FZ37YNAE4H203WJYC82&printablePointId=E50AC2BBF78C838D556145485744FD8B","https://liff.line.me/1654883656-XqwKRkd4/?searchId=378vocgx&shopcardProgramId=01HG807FZ37YNAE4H203WJYC82&printablePointId=E50AC2BBF78C838DCA942B2820565DF9"] };

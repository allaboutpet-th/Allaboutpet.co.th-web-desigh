// db-proxy: lets the shop's server (Vercel) and the one-off data move reach this database's REST API
// without the service_role key ever leaving Bolt. Callers send the shared secret in x-proxy-key.
// Deploy with JWT verification off. Secret to set in Bolt: PROXY_KEY (random, 32+ characters).
const env = (k) => Deno.env.get(k) ?? '';
const PASS = ['content-type', 'accept', 'prefer', 'range', 'range-unit'];

const sha = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
async function same(a, b) {
  const [x, y] = await Promise.all([sha(a), sha(b)]);
  return x.reduce((d, v, i) => d | (v ^ y[i]), 0) === 0;
}
const fail = (status, message) => new Response(JSON.stringify({ message }), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  const secret = env('PROXY_KEY');
  if (secret.length < 32) return fail(503, 'PROXY_KEY is not set (32+ characters)');
  if (!(await same(req.headers.get('x-proxy-key') ?? '', secret))) return fail(401, 'unauthorized');

  const url = new URL(req.url);
  const at = url.pathname.indexOf('/rest/v1/'); // only the data API: no auth, storage or functions
  if (at < 0) return fail(404, 'not found');

  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const headers = new Headers({ apikey: key, Authorization: 'Bearer ' + key });
  for (const h of PASS) if (req.headers.has(h)) headers.set(h, req.headers.get(h));
  const res = await fetch(env('SUPABASE_URL') + url.pathname.slice(at) + url.search, {
    method: req.method,
    headers,
    body: ['GET', 'HEAD'].includes(req.method) ? undefined : await req.arrayBuffer(),
  });
  const out = new Headers();
  for (const h of ['content-type', 'content-range']) if (res.headers.has(h)) out.set(h, res.headers.get(h));
  return new Response(res.body, { status: res.status, headers: out });
});

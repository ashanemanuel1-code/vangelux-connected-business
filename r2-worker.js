// VANGELUX image storage. Needs: R2 binding BUCKET, variables SUPABASE_URL and SUPABASE_ANON_KEY.
const ORIGINS = ['https://www.vangelux.com', 'https://vangelux.com'];
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const MAX = 10 * 1024 * 1024;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const cors = ORIGINS.includes(origin) ? {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      Vary: 'Origin',
    } : {};
    const reply = (text, status) => new Response(text, { status, headers: cors });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const key = new URL(request.url).pathname.slice(1);
    if (!/^r2\/[\w\-/]+\.(jpg|png|webp|gif|avif)$/.test(key)) return reply('Not found', 404);

    if (request.method === 'GET') {
      const file = await env.BUCKET.get(key);
      if (!file) return reply('Not found', 404);
      return new Response(file.body, { headers: {
        ...cors,
        'Content-Type': file.httpMetadata?.contentType || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      } });
    }

    if (request.method !== 'PUT' && request.method !== 'DELETE') return reply('Not allowed', 405);

    // Only signed-in staff may change files: Supabase checks the login token.
    const auth = request.headers.get('Authorization') || '';
    const check = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/is_staff`, {
      method: 'POST',
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: auth, 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!check.ok || (await check.json()) !== true) return reply('Staff only', 403);

    if (request.method === 'DELETE') {
      await env.BUCKET.delete(key);
      return reply('Deleted', 200);
    }

    const type = request.headers.get('Content-Type');
    if (!TYPES.includes(type)) return reply('Images only', 415);
    const body = await request.arrayBuffer();
    if (body.byteLength > MAX) return reply('Too large', 413);
    await env.BUCKET.put(key, body, { httpMetadata: { contentType: type } });
    return reply('Saved', 201);
  },
};

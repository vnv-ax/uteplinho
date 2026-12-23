// Cloudflare Worker: прокси для aviationweather.gov с CORS (бесплатный тариф подходит).
// Развернуть: wrangler deploy, затем прописать адрес в site/config.js (window.WW_PROXY).
export default {
  async fetch(req) {
    const h = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET', 'access-control-allow-headers': '*' };
    if (req.method === 'OPTIONS') return new Response(null, { headers: h });
    const u = new URL(req.url).searchParams.get('url') || '';
    if (!/^https:\/\/aviationweather\.gov\/api\/data\/(metar|taf)\?/.test(u)) return new Response('forbidden', { status: 403, headers: h });
    const r = await fetch(u, { cf: { cacheTtl: 120, cacheEverything: true } });
    return new Response(r.body, { status: r.status, headers: { ...h, 'content-type': 'application/json', 'cache-control': 'public, max-age=120' } });
  },
};

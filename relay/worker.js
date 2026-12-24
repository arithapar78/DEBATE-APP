// Outweigh wiki relay (Cloudflare Worker). Lets the site read openCaselist when the browser blocks
// the wiki's cross-site cookie. It stores and logs nothing.
const API = 'https://api.opencaselist.com/v1'
const ORIGINS = ['https://arithapar78.github.io', 'http://localhost:5173', 'http://localhost:4173']
const ALLOWED = /^\/(caselists(\/[^?#]*)?(\?[^#]*)?|search\?[^#]*|download\?path=[^#&]*)$/

export default {
  async fetch(req) {
    const origin = req.headers.get('origin') ?? ''
    if (!ORIGINS.includes(origin)) return new Response('Forbidden', { status: 403 })
    const cors = { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST', vary: 'origin' }
    const reply = (body, status, type = 'application/json') => new Response(body, { status, headers: { ...cors, 'content-type': type, 'cache-control': 'no-store' } })
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    const url = new URL(req.url)
    if (req.method === 'POST' && url.pathname === '/login') {
      const r = await fetch(`${API}/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: await req.text() })
      if (!r.ok) return reply('{}', r.status)
      const token = /caselist_token=([^;,\s]+)/.exec(r.headers.get('set-cookie') ?? '')?.[1]
      return token ? reply(JSON.stringify({ token }), 201) : reply('{}', 502)
    }
    const path = url.pathname + url.search
    if (req.method !== 'GET' || !ALLOWED.test(path) || path.includes('..')) return reply('{}', 404)
    const token = /^Bearer ([^;,\s]+)$/.exec(req.headers.get('authorization') ?? '')?.[1]
    if (!token) return reply('{}', 401)
    const r = await fetch(API + path, { headers: { cookie: `caselist_token=${token}` } })
    return reply(r.body, r.status, r.headers.get('content-type') ?? 'application/octet-stream')
  },
}

/** openCaselist adapter. On-demand reads only (no bulk crawling), using the user's own Tabroom-backed login. */
const API = 'https://api.opencaselist.com/v1'
export interface Caselist { slug: string; name: string; event: string; year: number }
export interface School { name: string; displayName?: string; state?: string }
export interface Team { name: string; display_name?: string }
export interface Round { round_id: number; tournament?: string; side?: string; round?: string; opponent?: string; judge?: string; report?: string; opensource?: string }
export interface Cite { cite_id: number; round_id: number; title?: string; cites?: string }
export interface Hit { id?: number; shard?: string; content?: string; path: string }
export class OCError extends Error { constructor(msg: string, public needsLogin = false) { super(msg) } }

let bridge = false
export const hasBridge = () => bridge
const pending = new Map<string, (r: { status: number; body: string; base64?: boolean }) => void>()
if (typeof window !== 'undefined') {
  window.addEventListener('message', e => {
    if (e.source !== window || e.origin !== location.origin || e.data?.source !== 'outweigh-ext') return
    if (e.data.type === 'ready') { bridge = true; window.dispatchEvent(new Event('outweigh-bridge')) }
    if (e.data.type === 'oc-result') { pending.get(e.data.id)?.(e.data); pending.delete(e.data.id) }
  })
  window.postMessage({ source: 'outweigh-app', type: 'ping' }, location.origin)
}
function viaBridge(path: string) {
  return new Promise<{ status: number; body: string; base64?: boolean }>((res, rej) => {
    const id = crypto.randomUUID()
    pending.set(id, res)
    setTimeout(() => { if (pending.delete(id)) rej(new OCError('The browser extension did not answer. Reload the page and try again.')) }, 30000)
    window.postMessage({ source: 'outweigh-app', type: 'oc', id, path }, location.origin)
  })
}
function fail(status: number): never {
  if (status === 401 || status === 403) throw new OCError('Not signed in to openCaselist. Connect below, or sign in on opencaselist.com with the extension installed.', true)
  if (status === 429) throw new OCError('openCaselist rate limit hit. Wait a minute.')
  throw new OCError(`openCaselist returned an error (${status}).`)
}
async function get(path: string): Promise<Response> {
  if (bridge) {
    const r = await viaBridge(path)
    if (r.status >= 400) fail(r.status)
    return new Response(r.base64 ? Uint8Array.from(atob(r.body), c => c.charCodeAt(0)) : r.body)
  }
  let r: Response
  try { r = await fetch(`${API}/${path}`, { credentials: 'include' }) } catch { throw new OCError('Could not reach openCaselist.') }
  if (!r.ok) fail(r.status)
  return r
}
const json = async <T>(path: string) => (await get(path)).json() as Promise<T>
const e = encodeURIComponent
export const oc = {
  async login(username: string, password: string) {
    let r: Response
    try { r = await fetch(`${API}/login`, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password, remember: true }) }) }
    catch { throw new OCError('Could not reach openCaselist.') }
    if (r.status === 401) throw new OCError('Wrong Tabroom username or password.')
    if (!r.ok) fail(r.status)
    try { await oc.caselists() } catch (x) {
      if (x instanceof OCError && x.needsLogin) throw new OCError('Your password was accepted, but this browser blocked openCaselist\'s cross-site cookie. Install the Outweigh extension (Settings) and sign in on opencaselist.com instead, or download files there and drag them in.')
      throw x
    }
  },
  caselists: () => json<Caselist[]>('caselists'),
  schools: (c: string) => json<School[]>(`caselists/${e(c)}/schools`),
  teams: (c: string, s: string) => json<Team[]>(`caselists/${e(c)}/schools/${e(s)}/teams`),
  rounds: (c: string, s: string, t: string) => json<Round[]>(`caselists/${e(c)}/schools/${e(s)}/teams/${e(t)}/rounds`),
  cites: (c: string, s: string, t: string) => json<Cite[]>(`caselists/${e(c)}/schools/${e(s)}/teams/${e(t)}/cites`),
  search: (q: string, shard: string) => json<Hit[]>(`search?q=${e(q)}&shard=${e(shard)}`),
  async file(path: string): Promise<File> {
    const b = await (await get(`download?path=${e(path)}`)).blob()
    return new File([b], path.split('/').pop() || 'wiki.docx')
  },
}

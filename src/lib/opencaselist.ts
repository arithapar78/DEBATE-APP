/** openCaselist adapter. On-demand reads only (no bulk crawling), using the user's own Tabroom-backed login. */
import { getSettings } from './settings'
const API = 'https://api.opencaselist.com/v1'
export interface Caselist { slug: string; name: string; event: string; year: number }
export interface School { name: string; displayName?: string; state?: string }
export interface Team { name: string; display_name?: string }
export interface Round { round_id: number; tournament?: string; side?: string; round?: string; opponent?: string; judge?: string; report?: string; opensource?: string }
export interface Cite { cite_id: number; round_id: number; title?: string; cites?: string }
export interface Hit { id?: number; shard?: string; content?: string; path: string }
export class OCError extends Error { constructor(msg: string, public needsLogin = false) { super(msg) } }

const TOKEN = 'outweigh.wikiToken'
/** Optional user-owned relay (relay/worker.js). Only workers.dev over HTTPS, matching the page's security policy. */
export const validRelay = (u: string) => /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.workers\.dev\/?$/i.test(u)
const relay = () => { const u = getSettings().wikiRelay.trim(); return validRelay(u) ? u.replace(/\/$/, '') : '' }
function fail(status: number): never {
  if (status === 401 || status === 403) throw new OCError('Not signed in to openCaselist. Connect with your Tabroom login.', true)
  if (status === 429) throw new OCError('openCaselist rate limit hit. Wait a minute.')
  throw new OCError(`openCaselist returned an error (${status}).`)
}
async function get(path: string): Promise<Response> {
  const via = relay(); const token = localStorage.getItem(TOKEN)
  let r: Response
  try {
    r = via ? await fetch(`${via}/${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} })
      : await fetch(`${API}/${path}`, { credentials: 'include' })
  } catch { throw new OCError(via ? 'Could not reach your relay.' : 'Could not reach openCaselist.') }
  if (!r.ok) fail(r.status)
  return r
}
const json = async <T>(path: string) => (await get(path)).json() as Promise<T>
const e = encodeURIComponent
export const oc = {
  async login(username: string, password: string) {
    const via = relay()
    let r: Response
    try { r = await fetch(`${via || API}/login`, { method: 'POST', credentials: via ? 'omit' : 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password, remember: true }) }) }
    catch { throw new OCError(via ? 'Could not reach your relay.' : 'Could not reach openCaselist.') }
    if (r.status === 401) throw new OCError('Wrong Tabroom username or password.')
    if (!r.ok) fail(r.status)
    if (via) localStorage.setItem(TOKEN, ((await r.json()) as { token: string }).token)
    try { await oc.caselists() } catch (x) {
      if (x instanceof OCError && x.needsLogin && !via) throw new OCError('Your password was accepted, but this browser blocked the wiki\'s cross-site cookie. Set up the free relay under Settings, then connect again.')
      throw x
    }
  },
  disconnect: () => localStorage.removeItem(TOKEN),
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

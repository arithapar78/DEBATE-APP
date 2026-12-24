// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
// @ts-expect-error plain JS worker
import worker from '../../relay/worker.js'

const origin = 'https://arithapar78.github.io'
const call = (path: string, init: RequestInit = {}, from = origin) => worker.fetch(new Request(`https://x.workers.dev${path}`, { ...init, headers: { origin: from, ...init.headers } }))
afterEach(() => vi.unstubAllGlobals())

describe('wiki relay', () => {
  it('turns the login cookie into a token and sends it back upstream', async () => {
    const up = vi.fn()
      .mockResolvedValueOnce(new Response('{}', { status: 201, headers: { 'set-cookie': 'caselist_token=abc123; Path=/; Domain=.opencaselist.com' } }))
      .mockResolvedValueOnce(new Response('[]', { headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', up)
    expect(await (await call('/login', { method: 'POST', body: '{}' })).json()).toEqual({ token: 'abc123' })
    const r = await call('/caselists', { headers: { authorization: 'Bearer abc123' } })
    expect(r.status).toBe(200)
    expect(r.headers.get('access-control-allow-origin')).toBe(origin)
    expect(up.mock.calls[1]).toEqual(['https://api.opencaselist.com/v1/caselists', { headers: { cookie: 'caselist_token=abc123' } }])
  })
  it('refuses other sites, other paths and missing tokens without calling the wiki', async () => {
    const up = vi.fn(); vi.stubGlobal('fetch', up)
    expect((await call('/caselists', {}, 'https://evil.example')).status).toBe(403)
    expect((await call('/openev', { headers: { authorization: 'Bearer a' } })).status).toBe(404)
    expect((await call('/caselists')).status).toBe(401)
    expect(up).not.toHaveBeenCalled()
  })
})

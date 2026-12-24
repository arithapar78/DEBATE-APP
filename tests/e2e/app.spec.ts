import { expect, test, type Page } from '@playwright/test'

async function boot(page: Page, settings: Record<string, unknown> = {}) {
  await page.addInitScript(s => { if (!localStorage.getItem('outweigh.settings')) localStorage.setItem('outweigh.settings', JSON.stringify(s)) }, { onboarded: true, apiKey: 'sk-test', resolution: 'Resolved: demo.', ...settings })
}
const sse = (text: string) => [
  ['message_start', { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, usage: { input_tokens: 10, output_tokens: 1 } } }],
  ['content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }],
  ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } }],
  ['content_block_stop', { type: 'content_block_stop', index: 0 }],
  ['message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 20 } }],
  ['message_stop', { type: 'message_stop' }],
].map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join('')
const scenario = { motionNote: '', flow: [{ speech: 'Constructive', side: 'Pro', args: ['Trade builds peace'] }], task: 'Give the rebuttal.', mustAnswer: ['Trade peace'] }
const verdict = { ballot: 'you', speaks: 28.5, score: 82, rfd: 'You answered the link.', rubric: [{ name: 'Weighing', score: 7, note: 'ok' }], strengths: [{ point: 'Signposted', quote: 'their first contention' }], fixes: [{ point: 'Weigh', quote: 'words never said', rewrite: 'Weigh on timeframe.' }], dropped: [], nextDrill: 'Weighing' }
const mockAI = (page: Page, status = 200) => page.route('https://api.anthropic.com/**', r => {
  if (status !== 200) return r.fulfill({ status, json: { type: 'error', error: { type: 'authentication_error', message: 'bad' } } })
  const body = r.request().postData() ?? ''
  const reply = body.includes('realistic Public Forum') ? scenario : body.includes('judging one practice speech') ? verdict : 'Add a warrant.'
  return r.fulfill({ status: 200, contentType: 'text/event-stream', body: sse(typeof reply === 'string' ? reply : JSON.stringify(reply)) })
})
const BLOCKS = '<h4>No link: rivals match prices</h4><p>Demo Author 24, demonstration data</p><p>Demonstration evidence text about prices falling.</p>'
const upload = (name: string, body = BLOCKS) => ({ name, mimeType: 'text/html', buffer: Buffer.from(body) })
async function importCard(page: Page) {
  await page.goto('/#/library')
  await page.locator('input[type=file]').setInputFiles(upload('demo.html'))
  await expect(page.getByRole('status')).toContainText('Imported 1 cards')
}

test('onboarding personalises the dashboard @mobile', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Display name').fill('Sam')
  await page.getByLabel('Current resolution').fill('Resolved: testing works.')
  await page.getByRole('button', { name: 'Start prepping' }).click()
  await expect(page.getByRole('heading', { name: 'Hi, Sam' })).toBeVisible()
  await expect(page.getByText('Resolved: testing works.')).toBeVisible()
})

test('every page renders without errors @mobile', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('401')) errors.push(m.text()) })
  await page.route('https://api.opencaselist.com/**', r => r.fulfill({ status: 401, json: {}, headers: { 'access-control-allow-origin': 'http://localhost:4173', 'access-control-allow-credentials': 'true' } }))
  await boot(page)
  for (const p of ['', 'cases', 'library', 'wiki', 'cutter', 'blocks', 'rhetoric', 'flow', 'timer', 'tournaments', 'lookup', 'breaks', 'bracket', 'drills', 'speech-review', 'case-review', 'learn', 'games', 'settings', 'ideas', 'help']) {
    await page.goto(`/#/${p}`)
    await expect(page.locator('main h1')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `overflow on /${p}`).toBeLessThanOrEqual(1)
  }
  expect(errors).toEqual([])
})

test('import evidence, search it, insert into a case, export', async ({ page }) => {
  await boot(page); await importCard(page)
  await page.getByLabel('Search evidence').fill('prices falling')
  await expect(page.getByRole('button', { name: 'No link: rivals match prices' })).toBeVisible()
  await page.goto('/#/cases')
  await page.getByRole('button', { name: 'New case' }).click()
  await page.getByLabel('Title', { exact: true }).fill('My Pro case')
  await page.getByRole('button', { name: 'Insert' }).click()
  await expect(page.getByRole('status').first()).toHaveText('Saved')
  await page.reload()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('My Pro case')
  await expect(page.getByRole('textbox', { name: 'Case text' })).toContainText('Demonstration evidence text')
  const dl = page.waitForEvent('download'); await page.getByRole('button', { name: 'DOCX' }).click()
  expect((await dl).suggestedFilename()).toBe('My Pro case.docx')
})

test('card cutter saves a card', async ({ page }) => {
  await boot(page); await page.goto('/#/cutter')
  await page.getByLabel('Argument tag').fill('Demo tag')
  await page.getByRole('textbox', { name: 'Evidence text' }).fill('Demonstration passage for cutting.')
  await page.getByRole('textbox', { name: 'Evidence text' }).selectText()
  await page.getByRole('button', { name: 'Underline' }).click()
  await page.getByRole('button', { name: 'Save card' }).click()
  await expect(page.getByRole('status')).toContainText('Saved to your library')
})

test('blocks can be reused on a flow that persists', async ({ page }) => {
  await boot(page); await page.goto('/#/blocks')
  await page.locator('input[type=file]').setInputFiles(upload('Price blocks.html'))
  await expect(page.getByRole('link', { name: 'Price blocks' })).toBeVisible()
  await page.goto('/#/flow'); await page.getByRole('button', { name: 'New flow (Pro first)' }).click()
  const first = page.getByLabel('Pro Constructive, row 1', { exact: true })
  await first.fill('C1 prices '); await first.press('Enter')
  await expect(page.getByLabel('Pro Constructive, row 2', { exact: true })).toBeFocused()
  const resp = page.getByLabel('Con Rebuttal, row 1', { exact: true })
  await resp.click(); await resp.press('Control+e')
  await page.getByRole('button', { name: 'Insert', exact: true }).click()
  await expect(resp).toHaveValue('No link: rivals match prices')
  await resp.press('Control+z'); await expect(resp).toHaveValue('')
  await resp.press('Control+Shift+Z'); await expect(resp).toHaveValue('No link: rivals match prices')
  await page.reload()
  await expect(first).toHaveValue('C1 prices ')
})

test('timer stays accurate after time jumps (inactive tab)', async ({ page }) => {
  await page.clock.install(); await boot(page); await page.goto('/#/timer')
  await page.getByRole('button', { name: 'Start', exact: true }).first().click()
  await page.clock.fastForward('01:30')
  await expect(page.getByRole('timer').first()).toHaveText('2:30')
})

test('a full drill: scenario, speech, decision, XP @mobile', async ({ page }) => {
  await mockAI(page); await boot(page)
  await page.goto('/#/drills')
  await page.locator('input[type=file]').setInputFiles(upload('Demo case.html'))
  await expect(page.getByRole('combobox', { name: 'Case', exact: true })).toContainText('Demo case')
  await page.getByRole('button', { name: 'Start drill' }).click()
  await expect(page.getByText('Trade builds peace')).toBeVisible()
  await page.getByRole('button', { name: 'Type it instead' }).click()
  await page.getByLabel('Transcript').fill('On their first contention the link fails because rivals simply match prices so nothing changes for families and you should weigh our timeframe first since it happens now.')
  await page.getByRole('button', { name: /judge.s decision/ }).click()
  await expect(page.getByText('You answered the link.')).toBeVisible()
  await expect(page.getByText('words never said')).toHaveCount(0)
  await page.getByRole('button', { name: 'Exit drill' }).click()
  await expect(page.getByText('82 XP').or(page.getByText('107 XP'))).toBeVisible()
})

test('microphone recording produces a deletable recording', async ({ page }) => {
  await mockAI(page); await boot(page); await page.goto('/#/speech-review')
  await page.getByRole('button', { name: 'Record' }).click()
  await page.waitForTimeout(800)
  await page.getByRole('button', { name: 'Stop recording' }).click()
  await expect(page.getByLabel('Your recording')).toBeVisible()
})

test('AI failures show a useful message', async ({ page }) => {
  await mockAI(page, 401); await boot(page); await page.goto('/#/rhetoric')
  await page.getByRole('textbox', { name: 'Original evidence' }).fill('Prices fell one percent.')
  await page.getByRole('button', { name: 'Write rhetoric' }).click()
  await expect(page.getByRole('alert')).toContainText('rejected the API key')
})

test('openCaselist rounds import into a drill', async ({ page }) => {
  const h = { 'access-control-allow-origin': 'http://localhost:4173', 'access-control-allow-credentials': 'true' }
  await page.route('https://api.opencaselist.com/**', r => {
    const u = r.request().url()
    if (u.includes('/download')) return r.fulfill({ headers: h, body: BLOCKS })
    const json = u.includes('/rounds') ? [{ round_id: 1, tournament: 'Demo Invitational', side: 'A', round: '1', opensource: 'hspf26/Demo/AB/demo-Pro.html' }] : u.includes('/cites') ? [] : u.includes('/teams') ? [{ name: 'AB', display_name: 'Demo AB' }] : u.includes('/schools') ? [{ name: 'Demo', displayName: 'Demo School' }] : [{ slug: 'hspf26', name: 'HS PF 2026-27' }]
    return r.fulfill({ headers: h, json })
  })
  await boot(page); await page.goto('/#/wiki')
  await page.getByRole('button', { name: 'Demo School' }).click()
  await page.getByRole('button', { name: 'Demo AB' }).click()
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  await page.getByRole('button', { name: 'Drill with this' }).click()
  await expect(page.getByRole('combobox', { name: 'Case', exact: true })).toContainText('demo-Pro')
})

test('tournament data, breaks, bracket', async ({ page }) => {
  await boot(page); await page.goto('/#/tournaments')
  await page.getByLabel('Tournament name').fill('Demo Open')
  await page.getByRole('button', { name: 'Add tournament' }).click()
  await page.getByLabel('Entries or results').fill('Demo AB, 5\nDemo CD, 4')
  await expect(page.getByRole('cell', { name: 'Demo CD' })).toBeVisible()
  await page.goto('/#/breaks'); await expect(page.getByText('Mathematical guarantee')).toBeVisible()
  await page.goto('/#/bracket'); await page.getByRole('button', { name: 'Load demo data' }).click()
  await expect(page.getByRole('heading', { name: 'Quarterfinals' })).toBeVisible()
  await page.getByRole('button', { name: '3. DEMO Team C' }).first().click()
})

test('wiki sign-in works through a relay', async ({ page }) => {
  let authed = ''
  await page.route('https://demo.me.workers.dev/**', r => {
    const u = r.request().url(); const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
    if (u.endsWith('/login')) return r.fulfill({ status: 201, headers: h, json: { token: 'tok' } })
    authed = r.request().headers().authorization ?? authed
    return r.fulfill({ status: authed ? 200 : 401, headers: h, json: u.includes('/schools') ? [{ name: 'Demo', displayName: 'Demo School' }] : [{ slug: 'hspf26', name: 'HS PF' }] })
  })
  await page.route('https://api.opencaselist.com/**', r => r.abort())
  await boot(page, { wikiRelay: 'https://demo.me.workers.dev' }); await page.goto('/#/wiki')
  await page.getByLabel('Tabroom email').fill('demo@example.com'); await page.getByLabel('Tabroom password').fill('demo')
  await page.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Demo School' })).toBeVisible()
  expect(authed).toBe('Bearer tok')
})

import { chromium, expect, test } from '@playwright/test'
import { resolve } from 'node:path'

// Loads the real unpacked extension. Only openCaselist's answers are stand-ins.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
test('extension bridges openCaselist and delivers cut cards', async ({ browserName: _browserName }, info) => {
  const ext = resolve('extension')
  const context = await chromium.launchPersistentContext(info.outputPath('profile'), {
    executablePath: process.env.CHROMIUM_PATH, channel: process.env.CHROMIUM_PATH ? undefined : 'chromium',
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  })
  const BLOCKS = '<h4>No link: demo</h4><p>Demo Author 24, demonstration data</p><p>Demonstration evidence only.</p>'
  await context.route('https://api.opencaselist.com/**', r => {
    const u = r.request().url()
    if (u.includes('/download')) return r.fulfill({ body: BLOCKS })
    const json = u.includes('/rounds') ? [{ round_id: 1, tournament: 'Demo Invitational', side: 'N', round: '2', opensource: 'hspf26/Demo/AB/demo-Con.html' }] : u.includes('/cites') ? [] : u.includes('/teams') ? [{ name: 'AB', display_name: 'Demo AB' }] : u.includes('/schools') ? [{ name: 'Demo', displayName: 'Demo School' }] : [{ slug: 'hspf26', name: 'HS PF' }]
    return r.fulfill({ json })
  })
  const page = await context.newPage()
  await page.addInitScript(() => localStorage.setItem('outweigh.settings', JSON.stringify({ onboarded: true })))
  await page.goto('http://localhost:4173/#/wiki')
  await page.getByRole('button', { name: 'Demo School' }).click()
  await page.getByRole('button', { name: 'Demo AB' }).click()
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'demo-Con' })).toBeVisible()
  const sw = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
  await sw.evaluate('chrome.storage.local.set({ queue: [{ tag: "Cut with the extension", cite: "Demo 24", body: "<p>Demonstration passage.</p>" }] })')
  await page.goto('http://localhost:4173/#/library')
  await expect(page.getByRole('button', { name: 'Cut with the extension' })).toBeVisible()
  await context.close()
})

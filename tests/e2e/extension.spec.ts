import { chromium, expect, test } from '@playwright/test'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'

// Loads the real unpacked extension.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
test('extension delivers cut cards to the library', async ({ browserName: _browserName }, info) => {
  const ext = resolve('extension')
  const context = await chromium.launchPersistentContext(info.outputPath('profile'), {
    executablePath: process.env.CHROMIUM_PATH, channel: process.env.CHROMIUM_PATH ? undefined : 'chromium',
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  })
  const page = await context.newPage()
  await page.addInitScript(() => localStorage.setItem('outweigh.settings', JSON.stringify({ onboarded: true })))
  await page.goto('http://localhost:4173/#/library')
  // Chrome derives an unpacked extension's id from its folder path.
  const id = createHash('sha256').update(ext).digest('hex').slice(0, 32).replace(/./g, c => String.fromCharCode(97 + parseInt(c, 16)))
  const popup = await context.newPage()
  await popup.goto(`chrome-extension://${id}/popup.html`)
  await popup.evaluate('chrome.storage.local.set({ queue: [{ tag: "Cut with the extension", cite: "Demo 24", body: "<p>Demonstration passage.</p>" }] })')
  await expect(page.getByRole('button', { name: 'Cut with the extension' })).toBeVisible()
  await context.close()
})

import { defineConfig, devices } from '@playwright/test'
const exe = process.env.CHROMIUM_PATH
export default defineConfig({
  testDir: 'tests/e2e', fullyParallel: true, reporter: 'line',
  use: { baseURL: 'http://localhost:4173', launchOptions: { executablePath: exe, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }, permissions: ['microphone'] },
  projects: [{ name: 'desktop', use: { viewport: { width: 1366, height: 850 } } }, { name: 'mobile', grep: /@mobile/, use: { ...devices['Pixel 7'] } }],
  webServer: { command: 'npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: false },
})

import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4187'
export default defineConfig({
  testDir: 'tests',
  use: { baseURL, reducedMotion: 'reduce' },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4187 --strictPort',
    url: baseURL,
  },
})

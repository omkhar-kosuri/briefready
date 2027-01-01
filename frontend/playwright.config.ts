import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

// Use the project's own Python environment when there is one (Windows, then Mac/Linux).
const python =
  ['../.venv/Scripts/python.exe', '../.venv/bin/python'].find((path) => existsSync(path)) ??
  'python'

const port = 8123

// Set PUBLIC_URL to test the deployed site instead of this computer.
const publicUrl = process.env.PUBLIC_URL

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: publicUrl ?? `http://127.0.0.1:${port}` },
  // The browser tests use the real setup: FastAPI serving the built React files.
  webServer: publicUrl ? undefined : {
    command: `"${python}" -m uvicorn app.main:app --app-dir ../backend --port ${port}`,
    url: `http://127.0.0.1:${port}/api/health`,
    // Blank settings make the tests behave the same on every computer.
    env: { LLM_PROVIDER: '', LLM_MODEL: '', LLM_API_KEY: '' },
  },
  projects: [
    { name: 'phone', use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 740 } } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
})

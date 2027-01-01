import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    // While developing, Vite serves the page and passes API calls to FastAPI.
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
  // Our security headers refuse files that are written into the styles, such as small fonts.
  build: { assetsInlineLimit: 0 },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: './src/testSetup.ts',
  },
})

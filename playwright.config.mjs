import { defineConfig } from '@playwright/test';

// Serves the static export; run `npm run export:web` first. E2E_PORT avoids a busy port.
const port = Number(process.env.E2E_PORT ?? 8081);

export default defineConfig({
  testDir: 'e2e',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  },
  webServer: {
    command: `python3 -m http.server ${port} --bind 127.0.0.1 --directory dist`,
    url: `http://127.0.0.1:${port}`,
  },
});

import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { THEME_COLORS } from './src/lib/theme.js'

// Sets day or night on <html> before the page first paints, so night visitors never
// see a flash of the day colours while the app's JavaScript downloads. It inlines
// src/lib/daylight.js itself, so the sunset maths lives in one place.
function themeBeforePaint() {
  return {
    name: 'theme-before-paint',
    transformIndexHtml(html) {
      const daylight = readFileSync(new URL('./src/lib/daylight.js', import.meta.url), 'utf8')
        .replace(/^export /gm, '')
      const script = `<script>(function () {
${daylight}
var colors = ${JSON.stringify(THEME_COLORS)};
var theme = new URLSearchParams(location.search).get('theme');
if (theme !== 'day' && theme !== 'night') theme = isNight(new Date()) ? 'night' : 'day';
if (theme === 'night') document.documentElement.dataset.theme = 'night';
document.querySelector('meta[name="theme-color"]').setAttribute('content', colors[theme]);
})()</script>`
      return html.replace('</head>', `${script}\n  </head>`)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), themeBeforePaint()],
  // Dev only: run `VITE_API_URL=/live-api npm run dev -- --host` to see the real
  // production data, also from a phone on the same Wi-Fi (same origin, so no CORS).
  server: {
    proxy: {
      '/live-api': {
        target: 'https://snowbelt-api.vercel.app',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/live-api/, ''),
      },
    },
  },
})

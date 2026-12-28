import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.{test,spec}.{js,jsx}'],
    // Unit tests exercise the isolated mock provider so they never depend on a
    // running backend. The running application uses the HTTP provider instead
    // (see src/config/env.js).
    env: {
      VITE_DATA_PROVIDER: 'mock',
    },
  },
})

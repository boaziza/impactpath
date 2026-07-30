import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Local dev convenience: proxy API calls to the Express server on :4000
    // so the frontend can use same-origin "/api" without CORS or env fiddling.
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
})

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  // Not Vite's default 5173: a service worker left there by another local app
  // would keep serving that app's page instead of this one.
  server: { port: 5188 },
  // three.js is one ~600 kB chunk, loaded only when someone enters the gallery
  build: { chunkSizeWarningLimit: 800 }
})

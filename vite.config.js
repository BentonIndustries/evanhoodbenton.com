import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  // three.js is one ~600 kB chunk, loaded only when someone enters the gallery
  build: { chunkSizeWarningLimit: 800 }
})

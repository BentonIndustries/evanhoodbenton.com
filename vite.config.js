import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { imageSize } from 'image-size'

// Adds each picture's proportions to collection.json as it's loaded, so the
// rooms can be laid out at once and the pictures can arrive afterwards.
const pictureSizes = {
  name: 'picture-sizes',
  enforce: 'pre',
  transform (code, id) {
    if (!id.endsWith('/src/collection.json')) return
    const data = JSON.parse(code)
    for (const work of data.works) {
      if (!work.src) continue
      let file
      try { file = readFileSync('public' + work.src) } catch {
        this.error(`collection.json: there is no file at public${work.src}`)
      }
      const { width, height, orientation } = imageSize(file)
      work.aspect = orientation >= 5 ? height / width : width / height
    }
    return { code: JSON.stringify(data), map: null }
  }
}

export default defineConfig({
  plugins: [pictureSizes, vue()],
  // Not Vite's default 5173: a service worker left there by another local app
  // would keep serving that app's page instead of this one.
  server: { port: 5188 },
  // three.js is one ~600 kB chunk, loaded separately from the front page
  build: { chunkSizeWarningLimit: 800 }
})

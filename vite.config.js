import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

export default defineConfig({
  base: './',
  build: {
    // One self-contained module, including Three.js, also used by portable.mjs.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        banner: '/*!\n' + readFileSync('node_modules/three/LICENSE', 'utf8') + '\n*/',
      },
    },
  },
})

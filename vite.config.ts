// Settings for Vite, which runs the site while developing and builds it for release.
// Vitest reads this file too.
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './', // the page finds its files next to itself, so it also works in a subfolder like GitHub Pages uses
  plugins: [vue()],
})

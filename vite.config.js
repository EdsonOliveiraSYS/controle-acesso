import { defineConfig } from 'vite'
import { createHtmlPlugin } from 'vite-plugin-html'
import { copyFileSync, cpSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

function copyPwaAssets() {
  return {
    name: 'copy-pwa-assets',
    closeBundle() {
      const outputDir = resolve('dist')
      mkdirSync(outputDir, { recursive: true })
      copyFileSync(resolve('sw.js'), resolve(outputDir, 'sw.js'))
      copyFileSync(resolve('manifest.json'), resolve(outputDir, 'manifest.webmanifest'))
      cpSync(resolve('icons'), resolve(outputDir, 'icons'), { recursive: true })
    }
  }
}

export default defineConfig({
  plugins: [
    copyPwaAssets(),
    createHtmlPlugin({
      inject: {
        data: {
          SUPABASE_URL: process.env.VITE_SUPABASE_URL,
          SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
        }
      }
    })
  ],
  server: {
    port: 3000,
    open: true
  }
})

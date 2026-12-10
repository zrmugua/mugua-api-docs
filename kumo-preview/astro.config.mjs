import { cpSync, createReadStream, existsSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@astrojs/react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'

const site = 'https://docs.668851.xyz'
const docsPublic = fileURLToPath(new URL('../docs/public', import.meta.url))
const types = { '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8', '.xml': 'application/xml' }

// Reuse the VitePress public folder (logo, llms.txt, robots.txt, ai-docs.json…) and emit a sitemap.
function sharedPublic() {
  return {
    name: 'mugua-shared-public',
    hooks: {
      'astro:config:setup': ({ updateConfig }) => updateConfig({
        vite: {
          plugins: [{
            name: 'mugua-shared-public-dev',
            configureServer(server) {
              server.middlewares.use((req, res, next) => {
                const file = path.join(docsPublic, decodeURIComponent((req.url || '/').split('?')[0]))
                if (!file.startsWith(docsPublic) || !existsSync(file) || !statSync(file).isFile()) return next()
                res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream')
                createReadStream(file).pipe(res)
              })
            }
          }]
        }
      }),
      'astro:build:done': ({ dir, pages }) => {
        const out = fileURLToPath(dir)
        cpSync(docsPublic, out, { recursive: true, force: false, errorOnExist: false })
        const urls = pages
          .map(({ pathname }) => pathname.replace(/\/$/, ''))
          .filter((pathname) => pathname !== '404' && !pathname.endsWith('.json'))
          .map((pathname) => site + '/' + (pathname ? pathname + '.html' : ''))
          .sort()
        const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
          + urls.map((url) => `  <url><loc>${url}</loc></url>`).join('\n') + '\n</urlset>\n'
        writeFileSync(path.join(out, 'sitemap.xml'), xml)
        console.log(`[mugua] 已复制 ${readdirSync(docsPublic).length} 个共享静态文件，sitemap 共 ${urls.length} 个地址`)
      }
    }
  }
}

export default defineConfig({
  site,
  output: 'static',
  build: { format: 'file' },
  integrations: [react(), sharedPublic()],
  vite: {
    plugins: [tailwindcss()],
    server: { fs: { allow: [fileURLToPath(new URL('../', import.meta.url))] } }
  }
})

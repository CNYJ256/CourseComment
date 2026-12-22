import { cpSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { pageSize, pagesPerFile, listFile, detailFile } from './src/catalog.js'
import { loadCatalog, publicDir, read } from './scripts/load-catalog.mjs'

const sections = loadCatalog()
const totals = sections.map(({ items }) => ({
  count: items.length, reviews: items.reduce((n, row) => n + row.c, 0)
}))

// Pre-sort small browse pages. Keep the complete indexes for full-text search.
function createParts(emit) {
  const size = pageSize * pagesPerFile
  for (const { path, index, items, filters, options, details } of sections) {
    // Serve the same stable order for filtering, fuzzy matches and browsing.
    emit(index, items)
    emit(filters, options)
    for (let start = 0; start < items.length; start += size) {
      emit(listFile(path, start / pageSize + 1), items.slice(start, start + size))
    }
    const groups = new Map()
    for (const [id, row] of Object.entries(details)) {
      const name = detailFile(path, Number(id))
      if (!groups.has(name)) groups.set(name, {})
      groups.get(name)[id] = row
    }
    for (const [name, group] of groups) emit(name, group)
  }
}

const parts = {
  name: 'catalog-pages',
  configureServer(server) {
    const files = new Map()
    createParts((name, value) => files.set('/data/' + name, JSON.stringify(value)))
    server.middlewares.use((req, res, next) => {
      const path = req.url.split('?')[0]
      if (!path.startsWith('/data/')) return next()
      const body = files.get(path)
      if (!body) return res.writeHead(404).end()
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(body)
    })
  },
  writeBundle({ dir }) {
    // Publish the generated catalog only, without the raw snapshots.
    for (const name of readdirSync(publicDir)) {
      if (name !== 'data') cpSync(new URL(name, publicDir), join(dir, name), { recursive: true })
    }
    createParts((name, value) => {
      const file = join(dir, 'data', name)
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, JSON.stringify(value))
    })
  }
}

export default defineConfig({
  base: './',
  plugins: [vue(), parts],
  // StarRating is the only lazy stylesheet (about 300 bytes).
  build: { cssCodeSplit: false, copyPublicDir: false },
  define: {
    __TOTALS__: JSON.stringify(totals),
    __SNAPSHOT_DATE__: JSON.stringify(read('yourtj/snapshot.json').date),
  },
})

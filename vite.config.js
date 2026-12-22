import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { catalog, archive, pageSize, pagesPerFile, byCredibility, listFile, detailFile, detailDirectory } from './src/catalog.js'

const data = new URL('./public/data/', import.meta.url)
const read = file => JSON.parse(readFileSync(new URL(file, data), 'utf8'))
const sections = [...catalog, archive].map(section => ({
  ...section, items: read(section.index).sort(byCredibility)
}))
const totals = sections.map(({ items }) => ({
  count: items.length, reviews: items.reduce((n, row) => n + row.c, 0)
}))

// Pre-sort small browse pages. Keep the complete indexes for full-text search.
function createParts(emit) {
  const size = pageSize * pagesPerFile
  for (const { path, index, items } of sections) {
    // Serve the same stable order for filtering, fuzzy matches and browsing.
    emit(index, items)
    for (let start = 0; start < items.length; start += size) {
      emit(listFile(path, start / pageSize + 1), items.slice(start, start + size))
    }
    const dir = detailDirectory(index)
    for (const file of readdirSync(new URL(dir, data))) {
      if (!/^\d+\.json$/.test(file)) continue
      const entries = read(dir + '/' + file)
      const groups = new Map()
      for (const [id, row] of Object.entries(entries)) {
        const name = detailFile(path, Number(id))
        if (!groups.has(name)) groups.set(name, {})
        groups.get(name)[id] = row
      }
      for (const [name, group] of groups) emit(name, group)
    }
  }
}

const parts = {
  name: 'catalog-pages',
  configureServer(server) {
    const files = new Map()
    createParts((name, value) => files.set('/data/' + name, JSON.stringify(value)))
    server.middlewares.use((req, res, next) => {
      const body = files.get(req.url)
      if (!body) return next()
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(body)
    })
  },
  writeBundle({ dir }) {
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
  build: { cssCodeSplit: false },
  define: {
    __TOTALS__: JSON.stringify(totals),
    __SNAPSHOT_DATE__: JSON.stringify(read('yourtj/snapshot.json').date),
  },
})

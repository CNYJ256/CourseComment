import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalog, archive, detailDirectory } from '../src/catalog.js'

const read = path => JSON.parse(readFileSync(new URL('../public/data/' + path, import.meta.url), 'utf8'))

for (const { label, index, filters } of [...catalog, archive]) {
  test(label + ' links every list entry to its detail and review count', () => {
    const rows = read(index)
    const options = read(filters)
    assert(Array.isArray(options.d) && options.d.length > 0)
    assert(rows.length > 0)
    assert.equal(new Set(rows.map(c => c.i)).size, rows.length)
    const dir = detailDirectory(index)
    const buckets = new Map()
    for (const row of rows) {
      const key = Math.floor(row.i / 1000)
      if (!buckets.has(key)) buckets.set(key, read(dir + '/' + key + '.json'))
      const detail = buckets.get(key)[row.i]
      assert.equal(detail.n, row.n, 'Name mismatch for ' + row.i)
      assert.equal(detail.rv.length, row.c, 'Review count mismatch for ' + row.i)
      if (index === 'yourtj/yourtj-index.min.json') {
        for (const review of detail.rv) {
          assert(review.by && Number.isFinite(review.ca), 'Missing attribution for ' + review.i)
        }
      }
    }
  })
}

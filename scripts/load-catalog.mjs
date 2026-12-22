import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalog, byCredibility } from '../src/catalog.js'
import { mergeCourses } from './merge-courses.mjs'

export const publicDir = new URL('../public/', import.meta.url)
export const read = file => JSON.parse(readFileSync(new URL('data/' + file, publicDir), 'utf8'))

function load(index, dir) {
  const items = read(index)
  const details = {}
  const buckets = new Map()
  for (const row of items) {
    const key = Math.floor(row.i / 1000)
    if (!buckets.has(key)) buckets.set(key, read(dir + '/' + key + '.json'))
    const detail = buckets.get(key)[row.i]
    assert(!details[row.i] && detail?.n === row.n && detail.rv.length === row.c,
      'Invalid or duplicate detail in ' + dir + ' for ' + row.i)
    details[row.i] = detail
  }
  return { items, details }
}

function courses(index, dir) {
  const { items, details } = load(index, dir)
  return items.map(item => ({ ...item, se: details[item.i].se, rv: details[item.i].rv }))
}

export function loadCatalog() {
  return catalog.map(section => {
    const data = section.path === '/courses'
      ? mergeCourses(courses('yourtj/yourtj-index.min.json', 'yourtj/yourtj-detail'),
        courses(section.index, 'course-detail'))
      : { ...load(section.index, 'mentor-detail'), filters: read(section.filters) }
    return { ...section, items: data.items.sort(byCredibility), details: data.details,
      options: data.filters, stats: data.stats }
  })
}

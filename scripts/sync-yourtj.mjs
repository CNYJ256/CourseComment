import { mkdirSync, readFileSync, writeFileSync, existsSync, renameSync, rmSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'
import assert from 'node:assert/strict'

const base = 'https://f.yourtj.de/api/forum/courses'
const root = fileURLToPath(new URL('../public/data/', import.meta.url))
const target = join(root, 'yourtj')
const read = file => JSON.parse(readFileSync(file, 'utf8'))
const save = (file, data) => writeFileSync(file, JSON.stringify(data))
const indexName = 'yourtj-index.min.json'
const today = () => new Date().toISOString().slice(0, 10)
const rating = c => Math.round((c.ratingAvg ?? 0) * 10) / 10
let nextRequest = 0
let pausedUntil = 0

// Space out request starts even when the previous response is slow.
async function request(path) {
  for (let attempt = 0; attempt < 5; attempt++) {
    do {
      const start = Math.max(nextRequest, pausedUntil, Date.now())
      nextRequest = start + 525
      await sleep(start - Date.now())
    } while (Date.now() < pausedUntil)
    let res
    try {
      res = await fetch(base + path, {
        headers: { Accept: 'application/json', 'User-Agent': 'CourseComment/1.0 (+https://github.com/CNYJ256/CourseComment)' },
        signal: AbortSignal.timeout(25000)
      })
      if (res.ok) {
        if (!res.headers.get('content-type')?.includes('application/json')) throw new Error('Expected JSON from ' + path)
        const { code, result } = await res.json()
        assert(code === 0 && Array.isArray(result?.list), 'Invalid response for ' + path + ', code ' + code)
        return result
      }
      await res.body?.cancel()
      if (res.status !== 429 && res.status < 500) throw new Error('HTTP ' + res.status + ' for ' + path)
    } catch (err) {
      if (attempt === 4 || (res && err.name !== 'TimeoutError' && !(err instanceof TypeError))) throw err
      console.warn(path, err.message, err.cause?.code)
    }
    const retry = res?.headers.get('retry-after')
    const retryMs = /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now()
    const delay = Math.max(2000 * 2 ** attempt, retryMs || 0)
    console.warn('Retry', path, res?.status, delay)
    pausedUntil = Math.max(pausedUntil, Date.now() + delay)
  }
  throw new Error('Retries exhausted for ' + path)
}

export async function courses(get) {
  const rows = new Map()
  let total
  for (let page = 1; ; page++) {
    const data = await get('?page=' + page + '&size=50')
    total ??= data.total
    assert(data.page === page && data.total === total && data.list.length && Number.isSafeInteger(total), 'Invalid page ' + page)
    for (const item of data.list) {
      assert(Number.isSafeInteger(item.id) && item.id > 0 && item.name && !rows.has(item.id), 'Invalid or repeated course ' + item.id)
      assert(Number.isSafeInteger(item.reviewCount ?? 0) && (item.reviewCount ?? 0) >= 0)
      assert(Number.isFinite(item.ratingAvg ?? 0), 'Invalid rating for ' + item.id)
      rows.set(item.id, item)
    }
    if (page % 25 === 0) console.log('Courses', rows.size, '/', total)
    if (!data.hasNext) break
    assert(rows.size < total)
  }
  assert.equal(rows.size, total)
  return [...rows.values()]
}

export async function reviews(course, get) {
  const rows = new Map()
  let cursor = ''
  const seen = new Set()
  let total
  do {
    assert(!seen.has(cursor), 'Repeated cursor for ' + course.id)
    seen.add(cursor)
    const path = '/' + course.id + '/reviews?pageSize=50' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '')
    const data = await get(path)
    total ??= data.total
    assert(Number.isSafeInteger(total) && total === data.total && data.list.length <= 50)
    for (const r of data.list) {
      assert(Number.isSafeInteger(r.id) && !rows.has(r.id) && Number.isFinite(Date.parse(r.createdAt)), 'Invalid review for ' + course.id)
      assert(typeof r.content === 'string' && Number.isFinite(r.rating), 'Invalid review fields for ' + course.id)
      rows.set(r.id, {
        i: r.id, r: r.rating, c: r.content, a: r.helpfulCount ?? 0,
        ca: Math.floor(Date.parse(r.createdAt) / 1000), by: r.author?.label || '匿名'
      })
    }
    cursor = data.nextCursor
    if (!cursor) assert.equal(rows.size, data.total, 'Incomplete reviews for ' + course.id)
    else assert(data.list.length && rows.size <= data.total)
  } while (cursor)
  return [...rows.values()]
}

// Before incremental sync every snapshot was a full download.
function lastFullDate(dir) {
  const file = join(dir, 'snapshot.json')
  if (!existsSync(file)) return null
  const snapshot = read(file)
  return snapshot.lastFullDate ?? snapshot.date
}

function previousReviews(dir) {
  const index = new Map(read(join(dir, indexName)).map(row => [row.i, row]))
  const buckets = new Map()
  return course => {
    const old = index.get(course.id)
    if (!old || old.c !== course.reviewCount || old.r !== rating(course)) return
    const key = Math.floor(course.id / 1000)
    if (!buckets.has(key)) {
      const file = join(dir, 'yourtj-detail', key + '.json')
      try {
        buckets.set(key, read(file))
      } catch (err) {
        if (err.code !== 'ENOENT' && !(err instanceof SyntaxError)) throw err
        console.warn('Rebuilding missing or invalid bucket', key)
        buckets.set(key, null)
      }
    }
    const detail = buckets.get(key)?.[course.id]
    const rv = detail?.rv
    if (!Array.isArray(rv) || rv.length !== old.c) return
    if (detail.avg !== undefined && detail.avg !== (course.ratingAvg ?? 0)) return
    const ids = new Set()
    for (const r of rv) {
      if (!Number.isSafeInteger(r?.i) || ids.has(r.i) || !Number.isFinite(r.ca) ||
          !Number.isFinite(r.r) || !Number.isFinite(r.a) || typeof r.c !== 'string' ||
          typeof r.by !== 'string' || !r.by) return
      ids.add(r.i)
    }
    return rv
  }
}

export function publish(items, details, dir = target, date = today(), lastFull = date) {
  const index = []
  const buckets = new Map()
  for (const c of items) {
    const rv = details.get(c.id) ?? []
    assert.equal(rv.length, c.reviewCount ?? 0, 'Review count changed for ' + c.id)
    const info = {
      n: c.name, o: c.primaryCode ?? '', t: c.teacherName || c.instructors?.join('、') || '',
      d: c.department ?? '', cr: (c.creditX10 ?? 0) / 10
    }
    index.push({ i: c.id, ...info, r: rating(c), c: rv.length })
    const bucket = Math.floor(c.id / 1000)
    if (!buckets.has(bucket)) buckets.set(bucket, {})
    // Remember the precise average without changing the one-decimal list rating.
    const avg = rv.length ? (c.ratingAvg ?? 0) : undefined
    buckets.get(bucket)[c.id] = { ...info, se: c.recentTerms ?? [], avg, rv }
  }
  const old = existsSync(join(dir, indexName)) ? read(join(dir, indexName)) : []
  const count = rows => rows.reduce((sum, item) => sum + item.c, 0)
  assert(index.length && index.length >= old.length * 0.9 && count(index) >= count(old) * 0.9, 'Unexpected drop in course or review count')
  // Do not trigger a Pages deployment just to advance the check date.
  const files = new Map([
    [indexName, JSON.stringify(index)],
    ['yourtj-filter-options.min.json', JSON.stringify({ d: [...new Set(index.map(c => c.d).filter(Boolean))].sort() })]
  ])
  for (const [key, bucket] of buckets) files.set(join('yourtj-detail', key + '.json'), JSON.stringify(bucket))
  if (lastFull === lastFullDate(dir) && [...files].every(([name, body]) => {
    const file = join(dir, name)
    return existsSync(file) && readFileSync(file, 'utf8') === body
  })) {
    console.log('No snapshot changes')
    return
  }
  const stage = mkdtempSync(dir + '-stage-')
  const backup = stage + '-backup'
  try {
    mkdirSync(join(stage, 'yourtj-detail'))
    save(join(stage, 'snapshot.json'), { source: 'f.yourtj.de', date, lastFullDate: lastFull })
    for (const [name, body] of files) writeFileSync(join(stage, name), body)
    if (existsSync(dir)) renameSync(dir, backup)
    try {
      renameSync(stage, dir)
    } catch (err) {
      if (existsSync(backup)) renameSync(backup, dir)
      throw err
    }
    rmSync(backup, { recursive: true, force: true })
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
  // Keep per-ID API counts intact for the next incremental comparison. Only
  // the merged catalog can supply the totals shown on the site.
  console.log('Saved raw snapshot:', index.length, 'course records and', count(index), 'review references')
}

export async function sync({ get = request, dir = target, full = false, scheduled = false, date = today(), cache } = {}) {
  const lastFull = lastFullDate(dir)
  // Retry a missed monthly refresh on the next scheduled run. Only a
  // successfully published snapshot advances the marker.
  full ||= !lastFull || !existsSync(join(dir, indexName)) ||
    (scheduled && lastFull.slice(0, 7) !== date.slice(0, 7))
  console.log(full ? 'Full sync' : 'Incremental sync', 'last full:', lastFull ?? 'none')
  if (cache) mkdirSync(cache, { recursive: true })
  // A local, per-run cache allows an interrupted download to resume.
  async function load(name, fn) {
    if (!cache) return fn()
    const file = join(cache, name + '.json')
    if (existsSync(file)) return read(file)
    const rows = await fn()
    save(file, rows)
    return rows
  }
  const items = await load('courses', () => courses(get))
  const lookup = full ? null : previousReviews(dir)
  const pending = []
  const details = new Map()
  for (const c of items) {
    if (!c.reviewCount) continue
    const cached = lookup?.(c)
    if (cached) details.set(c.id, cached)
    else pending.push(c)
  }
  const reused = details.size
  console.log(items.length, 'courses;', reused, 'reused,', pending.length, 'to fetch,',
    items.length - reused - pending.length, 'without reviews')
  const queue = pending.values()
  async function worker() {
    for (const c of queue) {
      const rv = await load(c.id, () => reviews(c, get))
      details.set(c.id, rv)
      const completed = details.size - reused
      if (completed % 100 === 0) console.log('Reviewed courses', completed, '/', pending.length)
    }
  }
  await Promise.all([worker(), worker()])
  publish(items, details, dir, date, full ? date : lastFull)
}

async function main() {
  if (process.argv.includes('--check')) {
    const sample = await request('?page=1&size=10&onlyWithReviews=1')
    const item = sample.list.find(c => c.reviewCount > 0)
    assert(item && item.name && item.id && sample.total > 0, 'No sample course received')
    const rows = await reviews(item, request)
    assert.equal(rows.length, item.reviewCount)
    console.log('API check passed for course', item.id, 'and', rows.length, 'reviews')
    return
  }
  await sync({
    full: process.argv.includes('--full'),
    scheduled: process.argv.includes('--scheduled'),
    cache: process.env.YOURTJ_RESUME_DIR
  })
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch(err => { console.error(err); process.exit(1) })
}

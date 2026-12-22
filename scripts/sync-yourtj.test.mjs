import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { courses, reviews, publish, sync } from './sync-yourtj.mjs'
import { mergeCourses } from './merge-courses.mjs'
import { auditCourses } from './audit-courses.mjs'

const course = {
  id: 1051, name: '示例课程', primaryCode: 'C01', creditX10: 25, teacherName: '示例教师',
  recentTerms: ['2026-2027-1'], department: '学院', ratingAvg: 4.5, reviewCount: 2,
}
const empty = { id: 1, name: '无评价' }
const review = {
  id: 11, rating: 4, content: '中文与 🌸', helpfulCount: 3, createdAt: '2026-01-20T08:00:00Z',
  author: { label: '匿名同学', id: 42 }, viewer: { canEdit: false }, contentHtml: '<p>html</p>',
}
const samples = [review, { ...review, id: 12, rating: 5, author: undefined }]

test('fetches the last course page and respects hasNext', async () => {
  const paths = []
  const result = await courses(path => {
    paths.push(path)
    return { page: paths.length, total: 2, hasNext: paths.length === 1, list: [paths.length === 1 ? course : empty] }
  })
  assert.deepEqual(paths, ['?page=1&size=50', '?page=2&size=50'])
  assert.deepEqual(result, [course, empty])
})

test('rejects duplicate IDs, incomplete indexes and missing data', async () => {
  for (const list of [[course, course], [empty], []]) {
    await assert.rejects(courses(() => ({ page: 1, total: 2, hasNext: false, list })))
  }
})

test('follows encoded cursors and keeps only public attribution and review fields', async () => {
  const paths = []
  const result = await reviews(course, path => {
    paths.push(path)
    return { total: 2, list: [samples[paths.length - 1]], nextCursor: paths.length === 1 ? 'x:+/1' : null }
  })
  assert.equal(paths[1], '/1051/reviews?pageSize=50&cursor=x%3A%2B%2F1')
  assert.deepEqual(result[0], {
    i: 11, c: '中文与 🌸', r: 4, ca: Date.parse(review.createdAt) / 1000, a: 3, by: '匿名同学'
  })
  assert.equal(result[1].by, '匿名')
})

test('rejects missing reviews, repeated cursors, duplicate reviews and invalid dates', async () => {
  for (const list of [[review], [review, review], [review, { ...samples[1], createdAt: 'invalid' }]]) {
    await assert.rejects(reviews(course, () => ({ total: 2, list })))
  }
  let i = 0
  await assert.rejects(reviews(course, () => ({ total: 3, list: [samples[i++]], nextCursor: 'same' })), /Repeated cursor/)
})

test('publishes consistent buckets, preserves old snapshot on failure', async t => {
  const parent = mkdtempSync(join(tmpdir(), 'yourtj-test-'))
  t.after(() => rmSync(parent, { recursive: true, force: true }))
  const dir = join(parent, 'data')
  const read = name => JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8'))
  const rv = await reviews(course, () => ({ list: samples, total: 2 }))
  const data = new Map([[course.id, rv]])
  publish([course, empty], data, dir)
  const index = read('yourtj-index.min')
  assert.deepEqual(index[0], { i: 1051, n: course.name, o: 'C01', t: course.teacherName, d: '学院', cr: 2.5, r: 4.5, c: 2 })
  assert.deepEqual(read('yourtj-filter-options.min'), { d: ['学院'] })
  assert.deepEqual(read('yourtj-detail/1')['1051'].rv, rv)
  assert.deepEqual(read('yourtj-detail/0')['1'].rv, [])
  assert.throws(() => publish([course, empty], new Map(), dir))
  assert.throws(() => publish([course], data, dir))
  assert.deepEqual(read('yourtj-index.min'), index)
  publish([course, { ...empty, name: '新名称' }], data, dir)
  assert.equal(read('yourtj-detail/0')['1'].n, '新名称')
})

function fixture(t) {
  const parent = mkdtempSync(join(tmpdir(), 'yourtj-sync-'))
  t.after(() => rmSync(parent, { recursive: true, force: true }))
  const dir = join(parent, 'yourtj')
  const read = name => JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8'))
  const snapshot = () => read('snapshot')
  const detail = id => read('yourtj-detail/' + Math.floor(id / 1000))[id]
  async function run(items, options = {}, response = () => samples) {
    const fetched = []
    const get = path => {
      if (path === '?page=1&size=50') return { page: 1, total: items.length, list: items, hasNext: false }
      const id = Number(path.match(/^\/(\d+)\/reviews\?pageSize=50$/)[1])
      fetched.push(id)
      const list = response(id)
      return { total: list.length, list }
    }
    await sync({ dir, get, date: '2026-12-06', ...options })
    return fetched.sort((a, b) => a - b)
  }
  return { run, read, snapshot, detail, dir }
}

test('full and incremental snapshots never multiply reviews shared across course codes', async t => {
  const { run, read, detail } = fixture(t)
  const other = { ...course, id: 1052, primaryCode: 'C02' }
  const merged = () => mergeCourses(read('yourtj-index.min').map(row => ({ ...row, ...detail(row.i) })), [])
  await run([course, other])
  const initial = merged()
  assert.deepEqual(auditCourses(initial), { courses: 1, reviews: 2 })
  assert.equal(initial.items[0].r, 4.5)
  const changed = [course, { ...other, reviewCount: 3 }]
  const response = id => id === course.id ? samples : [
    { ...review, content: '同一 ID 的另一份副本' }, samples[1], { ...review, id: 13, content: '一条新评价', rating: 3 }
  ]
  assert.deepEqual(await run(changed, {}, response), [other.id])
  const updated = merged()
  assert.deepEqual(auditCourses(updated), { courses: 1, reviews: 3 })
  assert.equal(updated.items[0].r, 4)
  assert.deepEqual(await run(changed, {}, response), [])
  assert.deepEqual(merged(), updated)
  await run([...changed].reverse(), { full: true }, response)
  assert.deepEqual(merged(), updated)
})

test('incremental downloads only new or changed reviews and refreshes course metadata', async t => {
  const { run, read, detail } = fixture(t)
  const items = Array.from({ length: 12 }, (_, i) => ({ ...course, id: 100 + i }))
  assert.deepEqual(await run(items), items.map(c => c.id))
  const next = items.slice(0, -1)
  next[0] = { ...next[0], teacherName: '新教师', recentTerms: ['新学期'] }
  next[1] = { ...next[1], reviewCount: 3 }
  next[2] = { ...next[2], ratingAvg: 4.51 }
  next[3] = { ...next[3], reviewCount: 0, ratingAvg: null }
  next.push(course, empty)
  const fetched = await run(next, { date: '2026-12-13' }, id =>
    id === 101 ? [...samples, { ...review, id: 13 }] : samples)
  assert.deepEqual(fetched, [101, 102, course.id])
  assert.equal(detail(100).t, '新教师')
  assert.deepEqual(detail(100).se, ['新学期'])
  assert.equal(detail(100).rv.length, 2)
  assert.equal(detail(101).rv.length, 3)
  assert.deepEqual(detail(103).rv, [])
  assert.equal(detail(111), undefined)
  assert(!read('yourtj-index.min').some(c => c.i === 111))
  assert.deepEqual(await run(next), [])
})

test('legacy snapshots are reusable and missing or corrupt buckets are repaired', async t => {
  const { run, dir, read, detail } = fixture(t)
  const items = [course, { ...course, id: 2 }]
  await run(items)
  const file = join(dir, 'yourtj-detail', '1.json')
  const bucket = read('yourtj-detail/1')
  delete bucket[course.id].avg
  writeFileSync(file, JSON.stringify(bucket))
  writeFileSync(join(dir, 'snapshot.json'), JSON.stringify({ date: '2026-12-01' }))
  assert.deepEqual(await run(items, { scheduled: true }), [])
  bucket[course.id].rv[0].by = ''
  writeFileSync(file, JSON.stringify(bucket))
  assert.deepEqual(await run(items), [course.id])
  assert.equal(detail(course.id).rv[0].by, review.author.label)
  writeFileSync(file, '{')
  assert.deepEqual(await run(items), [course.id])
  rmSync(file)
  assert.deepEqual(await run(items), [course.id])
})

test('first successful scheduled run of each month refreshes unchanged reviews and retries failures', async t => {
  const { run, snapshot, detail } = fixture(t)
  const items = [course, empty]
  await run(items)
  const before = snapshot()
  assert.deepEqual(await run(items, { scheduled: true, date: '2026-12-13' }), [])
  assert.deepEqual(snapshot(), before)
  const january = { scheduled: true, date: '2027-01-03' }
  await assert.rejects(run(items, january, () => [review]), /Review count changed/)
  assert.deepEqual(snapshot(), before)
  assert.equal(detail(course.id).rv.length, 2)
  const edits = [{ ...review, content: '修改后的评价', helpfulCount: 42 }, samples[1]]
  assert.deepEqual(await run(items, { ...january, date: '2027-01-10' }, () => edits), [course.id])
  assert.equal(snapshot().lastFullDate, '2027-01-10')
  assert.equal(detail(course.id).rv[0].a, 42)
  assert.deepEqual(await run(items, { ...january, date: '2027-01-17' }), [])
  assert.equal(detail(course.id).rv[0].c, '修改后的评价')
  assert.deepEqual(await run(items, { full: true, date: '2027-01-18' }), [course.id])
  assert.equal(snapshot().lastFullDate, '2027-01-18')
  assert.equal(detail(course.id).rv[0].c, review.content)
})

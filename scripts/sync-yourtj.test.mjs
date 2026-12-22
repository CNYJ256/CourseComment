import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { courses, reviews, publish } from './sync-yourtj.mjs'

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

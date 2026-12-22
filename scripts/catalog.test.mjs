import test from 'node:test'
import assert from 'node:assert/strict'
import { loadCatalog, read } from './load-catalog.mjs'
import { mergeCourses } from './merge-courses.mjs'
import { auditCourses } from './audit-courses.mjs'

const sections = loadCatalog()
for (const { label, items, options, details } of sections) {
  test(label + ' links every list entry to its detail and review count', () => {
    assert(options.d.length && items.length)
    assert.equal(new Set(items.map(c => c.i)).size, items.length)
    for (const row of items) {
      const detail = details[row.i]
      assert.equal(detail.n, row.n)
      assert.equal(detail.rv.length, row.c)
    }
    for (const detail of Object.values(details)) {
      if (detail.redirect) assert(details[detail.redirect].rv)
    }
  })
}

test('the published courses account for both inputs and preserve the military theory reviews once', () => {
  assert.deepEqual(sections.map(s => s.label), ['课程评价', '导师评价'])
  const { items, details, stats } = sections[0]
  const forum = read('yourtj/yourtj-index.min.json')
  const backup = read('courses-index.min.json')
  const count = rows => rows.reduce((sum, row) => sum + row.c, 0)
  assert.equal(stats.matched + stats.added, count(backup))
  assert.equal(count(items), count(forum) - stats.excluded - stats.forumDuplicates + stats.added)
  assert.deepEqual(auditCourses(sections[0]), { courses: items.length, reviews: count(items) })
  assert(stats.matched > 7000)
  const military = row => row.n === '军事理论' && row.t === '郑义炜'
  const matches = items.filter(military)
  assert.equal(matches.length, 1)
  const course = details[matches[0].i]
  assert(course.otherCodes.includes('36002910'))
  assert(course.rv.some(r => r.se && r.by))
  assert.equal(course.rv.length, new Set(course.rv.map(r => [r.ca, r.r, r.c].join('|'))).size)
  for (const row of backup.filter(military)) assert.equal(details[row.i].redirect, course.i)
  for (const item of items) {
    const { rv } = details[item.i]
    assert.equal(item.r, rv.length ? Math.round(rv.reduce((n, r) => n + r.r, 0) * 10 / rv.length) / 10 : 0)
    for (const [i, review] of rv.entries()) {
      assert(!i || rv[i - 1].ca >= review.ca)
      assert(!review.source || review.by)
      assert.doesNotMatch(review.c, /yourtj/i)
    }
  }
})

test('short comments posted on different days and separate authors survive', () => {
  const review = { i: 1, c: '伟大无需多言', r: 5, ca: 1704067210, by: '甲' }
  const { items } = mergeCourses([{
    i: 1, n: '军事理论', t: '郑义炜', o: 'AFD1101',
    rv: [review, { ...review, i: 2, by: '乙' }, { ...review, i: 3, ca: review.ca + 86400 }],
  }], [])
  assert.equal(items[0].c, 3)
})

test('deduplication preserves backup-only reviews, attribution, grades and separate teachers', () => {
  const row = { i: 1, n: '高等数学（A）', t: '李老师', o: 'M123', d: '数学学院' }
  const review = { i: 3, c: '### 课程内容：\n极限', by: '甲', ca: 1704067210, r: 5 }
  const old = { i: 3, c: '课程内容：极限', ca: '2024/01/01 08:00', s: '优', se: '秋', r: 5 }
  const { items, details, stats } = mergeCourses([
    { ...row, rv: [review] },
    { ...row, i: 2, o: 'M124', rv: [review] },
    { ...row, i: 3, t: '陈老师', rv: [{ ...review, i: 5, c: '另一门课' }] },
  ], [
    { ...row, n: '高等数学(A)', o: '12345', g: ['必修'], rv: [old, { ...old, i: 4, c: '其他内容', r: 3 }] },
    { ...row, i: 2, t: '陈老师', rv: [{ ...old, i: 5 }] },
    { ...row, i: 4, t: '王老师', rv: [{ ...old, i: 6, c: '仅备份收录' }] },
  ])
  assert.equal(items.length, 3)
  assert.deepEqual(stats, { excluded: 0, forumDuplicates: 1, matched: 2, added: 2, teacherConflicts: 1 })
  const course = details[items[0].i]
  assert.deepEqual(course.otherCodes, ['M124', '12345'])
  assert.deepEqual(course.g, ['必修'])
  assert.equal(course.r, 4)
  assert.equal(course.c, 2)
  assert.equal(course.rv[0].by, '甲')
  assert.equal(course.rv[0].s, '优')
  assert.equal(course.rv[1].c, '其他内容')
  assert.equal(details[4].rv[0].c, '仅备份收录')
})

test('use the latest rating for a reposted long review even across codes and backup copies', () => {
  const old = { i: 1, by: '甲', r: 5, c: '## 授课质量：' + '讲解清晰举例丰富'.repeat(10), ca: 1704067210 }
  const recent = { ...old, i: 2, c: old.c.slice(3), ca: old.ca + 86400, r: 1 }
  const first = { i: 1, n: '中国近现代史纲要', t: '胡键', o: 'C01', rv: [old] }
  const second = { ...first, i: 2, o: 'D02', rv: [recent] }
  const backup = [{ ...first, rv: [{ i: 1, c: old.c, r: 5, ca: '2024/01/01 08:00', s: '中' }] }]
  const result = mergeCourses([first, second], backup)
  assert.deepEqual(result, mergeCourses([second, first], backup))
  assert.deepEqual(auditCourses(result), { courses: 1, reviews: 1 })
  const [row] = result.items
  assert.equal(row.r, 1)
  const [kept] = result.details[row.i].rv
  assert.equal(kept.source, 2)
  assert.equal(kept.s, '中')
  assert.equal(kept.i, 2)
})

test('exclude the test thread and fail closed on ambiguous IDs or inflated published counts', () => {
  const review = { i: 1, r: 3, by: '甲', ca: 1, c: '教学安排'.repeat(20) }
  const course = { i: 1, n: '课程', o: 'C01', t: '教师', rv: [review] }
  const admin = { ...course, i: 2, d: 'ADMIN', o: 'TEST' }
  const result = mergeCourses([course, admin], [])
  assert.equal(result.stats.excluded, 1)
  assert.deepEqual(auditCourses(result), { courses: 1, reviews: 1 })
  assert.throws(() => mergeCourses([course, { ...course, i: 3, t: '另一位' }], []), /Conflicting courses/)
  const row = result.items[0]
  assert.throws(() => auditCourses({ ...result, items: [row, row] }), /duplicate course/)
  const detail = result.details[row.i]
  detail.rv.push({ ...detail.rv[0] })
  assert.throws(() => auditCourses(result), /Count mismatch/)
  row.c = detail.c = 2
  assert.throws(() => auditCourses(result), /invalid review/)
  detail.rv[1].i++
  assert.throws(() => auditCourses(result), /Repeated review/)
})

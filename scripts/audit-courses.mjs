import assert from 'node:assert/strict'
import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { loadCatalog, read } from './load-catalog.mjs'
import { courseKey, isTestCourse, longReviewLength, reviewText } from './merge-courses.mjs'
import { detailFile, listFile, pageSize, pagesPerFile } from '../src/catalog.js'

export function auditCourses({ items, details }) {
  const courses = new Set()
  const ids = new Set()
  for (const row of items) {
    const key = courseKey(row)
    assert(!isTestCourse(row) && !courses.has(key), 'Test or duplicate course ' + key)
    courses.add(key)
    const { rv, se, ...summary } = details[row.i]
    assert.deepEqual(summary, row, 'Detail mismatch for ' + key)
    assert.equal(row.c, rv.length, 'Count mismatch for ' + key)
    const bodies = new Map()
    let sum = 0
    for (const review of rv) {
      const id = (review.source ? 'forum/' : 'backup/') + review.i
      assert(Number.isSafeInteger(review.i) && !ids.has(id), 'Repeated or invalid review ' + id)
      ids.add(id)
      const text = reviewText(review.c)
      const signature = JSON.stringify([review.by, text])
      const previous = bodies.get(signature) ?? []
      if (text) {
        const repeated = previous.some(other => text.length >= longReviewLength ||
          (other.r === review.r && Math.abs(other.ca - review.ca) <= 60))
        assert(!repeated, 'Repeated review in ' + key + ' at ' + id)
      }
      previous.push(review)
      bodies.set(signature, previous)
      sum += review.r
    }
    assert.equal(row.r, rv.length ? Math.round(sum * 10 / rv.length) / 10 : 0, 'Rating mismatch for ' + key)
  }
  return { courses: courses.size, reviews: ids.size }
}

// Inspect the actual Pages artifact, including the browse pages and every detail
// bucket. This also catches stale files or an accidental copy of the raw inputs.
function verifyBuild(section) {
  const root = new URL('../dist/data/', import.meta.url)
  const json = file => JSON.parse(readFileSync(new URL(file, root), 'utf8'))
  for (const dir of ['yourtj', 'yourtj-legacy', 'course-detail']) {
    assert(!existsSync(new URL(dir, root)), 'Raw source published: ' + dir)
  }
  const { path, index, items, details } = section
  // Undefined optional fields are omitted when Vite serializes the catalog.
  const same = (actual, expected) => JSON.stringify(actual) === JSON.stringify(expected)
  assert(same(json(index), items), 'Published course index differs from the audited catalog')
  const size = pageSize * pagesPerFile
  const dir = 'parts' + path
  assert.equal(readdirSync(new URL(dir + '/list', root)).length, Math.ceil(items.length / size))
  for (let i = 0; i < items.length; i += size) {
    const name = listFile(path, i / pageSize + 1)
    assert(same(json(name), items.slice(i, i + size)), 'Invalid list page ' + name)
  }
  let count = 0
  for (const file of readdirSync(new URL(dir + '/detail', root))) {
    const name = dir + '/detail/' + file
    for (const [id, detail] of Object.entries(json(name))) {
      assert.equal(name, detailFile(path, Number(id)))
      assert(same(detail, details[id]), 'Invalid published course ' + id)
      count++
    }
  }
  assert.equal(count, Object.keys(details).length, 'Missing published details')
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const section = loadCatalog().find(s => s.path === '/courses')
  const { courses, reviews } = auditCourses(section)
  const { excluded, forumDuplicates, matched, added, teacherConflicts } = section.stats
  const count = index => read(index).reduce((n, row) => n + row.c, 0)
  const raw = count('yourtj/yourtj-index.min.json')
  const backup = count('courses-index.min.json')
  assert.equal(backup, matched + added, 'Unaccounted backup reviews')
  assert.equal(reviews, raw - excluded - forumDuplicates + added, 'Unaccounted course reviews')
  if (process.argv.includes('--dist')) verifyBuild(section)
  const report = [
    '### 课程去重校验通过',
    '',
    '- 网站共 ' + courses + ' 门课、' + reviews + ' 条评价。',
    '- 论坛原始 ' + raw + ' 条，排除测试 ' + excluded + ' 条，去重 ' + forumDuplicates + ' 条。',
    '- 社区备份 ' + backup + ' 条，已匹配 ' + matched + ' 条，补充 ' + added + ' 条。',
    '- 其中教师归属不同的转载 ' + teacherConflicts + ' 条，按论坛归属计一次。',
    ''
  ].join('\n')
  console.log(report)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report)
}

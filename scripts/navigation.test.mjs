import test from 'node:test'
import assert from 'node:assert/strict'
import { getSection, listRequest, detailPath } from '../src/data.js'
import { searchRows } from '../src/searchClient.js'

test('browse uses four-page parts and clamps page numbers before requesting', () => {
  const section = getSection('/courses/')
  const request = page => listRequest(section, { page, q: '  ', s: 'ignored' }, 125)
  assert.equal(request(0).file, 'parts/courses/list/0.json')
  assert.equal(request(4).file, request(1).file)
  assert.equal(request(5).file, 'parts/courses/list/1.json')
  assert.equal(request(999).file, request(5).file)
})

test('filters load the sorted index without a keyword search', () => {
  for (const [path, filter] of [['/mentors', 's'], ['/courses', 'g'], ['/courses', 'd']]) {
    const section = getSection(path)
    const request = listRequest(section, { [filter]: 'example' }, 120)
    assert.equal(request.file, section.index)
    assert.equal(request.term, '')
    assert.equal(request.department || request.category, 'example')
    assert.equal(listRequest(section, { q: ' math ' }, 120).term, 'math')
  }
})

test('detail buckets separate courses and mentors and skip invalid IDs', () => {
  const file = (section, id) => detailPath({ meta: { section }, params: { id } })
  assert.equal(file('/courses', '49'), 'parts/courses/detail/0.json')
  assert.equal(file('/mentors', '50'), 'parts/mentors/detail/1.json')
  for (const id of ['x', '1.5', '-10', 'Infinity']) assert.equal(file('/courses', id), null)
})

test('course abbreviations work with other keywords, old codes and unlisted short forms', async () => {
  const rows = [
    { n: '高等数学（A）上', t: '张三', o: 'M101', otherCodes: ['12345678'] },
    { n: '高等数学（B）上', t: '李四', o: 'M201', otherCodes: ['12345679'] },
    { n: '大学物理实验', t: '张三' },
    { n: '工程制图', t: '李四' },
  ]
  const search = term => searchRows(rows, false, term)
  assert.deepEqual(await search('高数'), rows.slice(0, 2))
  assert.deepEqual(await search('高数 张三'), [rows[0]])
  assert.deepEqual(await search('12345678'), [rows[0]])
  assert.deepEqual(await search('高数 m201'), [rows[1]])
  assert.deepEqual(await search('大物'), [rows[2]])
  assert.deepEqual(await search('工图 李四'), [rows[3]])
  assert.deepEqual(await searchRows([{ n: '高等数学' }], true, '高数'), [])
})

test('search fallback reuses identical results and switches libraries and fields', async () => {
  const courses = [
    { n: '高等数学', t: '李老师', o: 'M1001' },
    { n: '高等数学', t: '陈老师', o: 'M1002' }
  ]
  const mentors = [{ n: '李老师', s: '同济大学', d: '建筑学院' }]
  const results = searchRows(courses, false, '数学 李')
  assert.equal(searchRows(courses, false, '数学 李'), results)
  assert.deepEqual(await results, [courses[0]])
  assert.deepEqual(await searchRows(mentors, true, '同济 建筑'), mentors)
  assert.deepEqual(await searchRows(courses, false, '同济 建筑'), [])
  assert.deepEqual(await searchRows(courses, false, '数学'), courses)
})

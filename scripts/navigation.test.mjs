import test from 'node:test'
import assert from 'node:assert/strict'
import { getSection, listRequest, detailPath } from '../src/data.js'
import { searchRows } from '../src/searchClient.js'

test('browse uses four-page parts and clamps page numbers before requesting', () => {
  const section = getSection('/yourtj/archive/')
  const request = page => listRequest(section, { page, q: '  ', g: 'ignored' }, 125)
  assert.equal(request(0).file, 'parts/yourtj/archive/list/0.json')
  assert.equal(request(4).file, request(1).file)
  assert.equal(request(5).file, 'parts/yourtj/archive/list/1.json')
  assert.equal(request(999).file, request(5).file)
})

test('filters load the sorted index without a keyword search', () => {
  for (const [path, filter] of [['/mentors', 's'], ['/courses', 'g'], ['/yourtj', 'd']]) {
    const section = getSection(path)
    const request = listRequest(section, { [filter]: 'example' }, 120)
    assert.equal(request.file, section.index)
    assert.equal(request.term, '')
    assert.equal(request.department || request.category, 'example')
    assert.equal(listRequest(section, { q: ' math ' }, 120).term, 'math')
  }
})

test('detail buckets distinguish current and archived IDs and skip invalid IDs', () => {
  const file = (section, id) => detailPath({ meta: { section }, params: { id } })
  assert.equal(file('/yourtj', '49'), 'parts/yourtj/detail/0.json')
  assert.equal(file('/yourtj/archive', '50'), 'parts/yourtj/archive/detail/1.json')
  for (const id of ['x', '1.5', '-10', 'Infinity']) assert.equal(file('/courses', id), null)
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

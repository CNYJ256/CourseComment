import assert from 'node:assert/strict'
import { forumOffset } from '../src/catalog.js'

const normalize = text => text.normalize('NFKC').replace(/\s+/g, '').toLowerCase()
export function courseKey(row) {
  const teacher = normalize(row.t)
  return JSON.stringify([normalize(row.n), teacher, teacher ? null : row.o])
}
export const isTestCourse = row => row.d === 'ADMIN' && row.o === 'TEST'
export const longReviewLength = 60

// The backup uses Beijing time with minute precision. Forum timestamps are Unix seconds.
function timestamp(value) {
  if (typeof value === 'number') return value
  const seconds = Date.parse(value.replaceAll('/', '-').replace(' ', 'T') + '+08:00') / 1000
  assert(Number.isFinite(seconds), 'Invalid review date ' + value)
  return seconds
}

// Importing the same text changed headings, line breaks and escaped HTML.
export function reviewText(text) {
  return normalize(text).replace(/&(?:lt|gt);|<br\/?>|[^\p{L}\p{N}]/gu, '')
}

function displayText(text) {
  return text.replace(/\[([^\]]*)\]\([^)\n]*yourtj[^)\n]*\)/gi, '$1')
    .replace(/(?:https?:\/\/)?(?:[\w-]+\.)*yourtj\.de[^\s)]*/gi, '原站')
    .replace(/yourtj/gi, '原站')
}

function duplicate(entries, group, review, text) {
  const minute = Math.floor(review.ca / 60)
  let migrated
  for (const entry of entries) {
    const other = entry.review
    if (review.by && review.by !== other.by) continue
    const sameCourse = group === entry.group
    // A corrected rating does not turn the same long review into a new vote.
    if (sameCourse && text.length >= longReviewLength && entry.text === text) return entry
    if (other.r !== review.r) continue
    const sameMinute = Math.floor(other.ca / 60) === minute
    if (entry.text === text && text) {
      // Migrated reviews sometimes changed teacher. Require the same title,
      // rating, minute and body before trusting the forum's assignment.
      if (sameMinute && !review.source && other.source) migrated = entry
      if (sameCourse && Math.abs(other.ca - review.ca) <= 60) return entry
    }
    // A longer edited copy can retain both ends of the original comment.
    if (sameCourse && sameMinute && !review.source && other.source && text.length >= 80 &&
        entry.text.startsWith(text.slice(0, 20)) && entry.text.endsWith(text.slice(-40))) return entry
  }
  return migrated
}

export function mergeCourses(forum, backup) {
  const groups = new Map()
  const byTitle = new Map()
  const aliases = new Map()
  const stats = { excluded: 0, forumDuplicates: 0, matched: 0, added: 0, teacherConflicts: 0 }

  function addCourse(row, current) {
    const key = courseKey(row)
    const id = current ? forumOffset + row.i : row.i
    assert(current || id < forumOffset, 'Backup course ID outside reserved range')
    if (!groups.has(key)) {
      groups.set(key, { i: id, n: row.n, t: row.t, d: '', cr: 0, codes: new Set(),
        tags: new Set(), semesters: new Set(), rv: [] })
    }
    const group = groups.get(key)
    if (id !== group.i) aliases.set(id, group.i)
    group.d ||= row.d
    group.cr ||= row.cr
    if (row.o) group.codes.add(row.o)
    for (const tag of row.g ?? []) group.tags.add(tag)
    for (const semester of row.se ?? []) group.semesters.add(semester)

    return group
  }

  function addSource(rows, current) {
    // IDs are scoped to the upstream database, not the individual course code.
    const byId = new Map()
    const pending = []
    for (const row of rows) {
      if (isTestCourse(row)) {
        stats.excluded += row.rv.length
        continue
      }
      const group = addCourse(row, current)
      const title = normalize(row.n)
      if (!byTitle.has(title)) byTitle.set(title, [])
      for (const raw of row.rv) {
        if (current) assert(raw.by && Number.isFinite(raw.ca), 'Missing attribution for ' + raw.i)
        const review = { ...raw, ca: timestamp(raw.ca), c: displayText(raw.c) }
        if (current) review.source = row.i
        pending.push({ group, review, title })
      }
    }

    // Process the newest version first, independent of course code or API order.
    pending.sort((a, b) => b.review.ca - a.review.ca || b.review.i - a.review.i)
    for (const { group, review, title } of pending) {
      const entries = byTitle.get(title)
      const text = reviewText(review.c)
      const known = byId.get(review.i)
      assert(!known || known.group === group, 'Conflicting courses for review ' + review.i)
      const match = known?.entry ?? duplicate(entries, group, review, text)
      const entry = match ?? { group, text, review }
      byId.set(review.i, { group, entry })
      if (match) {
        if (current) stats.forumDuplicates++
        else {
          stats.matched++
          if (match.group !== group) stats.teacherConflicts++
          match.review.s ||= review.s
          match.review.se ||= review.se
        }
        continue
      }
      if (!current) stats.added++
      group.rv.push(review)
      entries.push(entry)
    }
  }

  // Prefer the modern alphanumeric code. Stable tie-breaking keeps links
  // independent of the order in which the sync returned the courses.
  const rank = row => /^[a-z]/i.test(row.o) ? 0 : 1
  addSource([...forum].sort((a, b) => rank(a) - rank(b) || a.i - b.i), true)
  addSource(backup, false)

  const items = []
  const details = {}
  for (const { codes, tags, semesters, rv, ...course } of groups.values()) {
    const [o, ...otherCodes] = codes
    const c = rv.length
    const r = c ? Math.round(rv.reduce((sum, review) => sum + review.r, 0) * 10 / c) / 10 : 0
    const item = { ...course, o, c, r }
    if (otherCodes.length) item.otherCodes = otherCodes
    if (tags.size) item.g = [...tags]
    items.push(item)
    const se = [...semesters].filter(s => s !== '其他').sort().reverse()
    if (semesters.has('其他')) se.push('其他')
    details[item.i] = { ...item, se, rv: rv.sort((a, b) => b.ca - a.ca) }
  }
  for (const [id, redirect] of aliases) details[id] = { redirect }
  const options = key => [...new Set(items.flatMap(item => item[key]).filter(Boolean))].sort()
  return { items, details, filters: { d: options('d'), g: options('g') }, stats }
}

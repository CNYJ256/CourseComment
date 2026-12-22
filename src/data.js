import { startSearchWorker } from './searchClient.js'
import { archive, catalog, detailFile, listFile, pageSize } from './catalog.js'

const sections = [...catalog, archive]
const cache = new Map()

// Share in-flight requests with the router and keep recent pages for back navigation.
export function json(file) {
  let request = cache.get(file)
  if (request) {
    cache.delete(file)
  } else {
    request = fetch(import.meta.env.BASE_URL + 'data/' + file)
      .then(response => {
        if (!response.ok) throw new Error('HTTP ' + response.status)
        return response.json()
      })
    request.catch(() => {
      if (cache.get(file) === request) cache.delete(file)
    })
  }
  cache.set(file, request)
  if (cache.size > 16) cache.delete(cache.keys().next().value)
  return request
}

export function listRequest(section, query, count) {
  const term = String(query.q || '').trim()
  const category = section.path === '/mentors' ? query.s : section.path === '/courses' ? query.g : ''
  const department = query.d
  const search = Boolean(term || category || department)
  const page = Math.min(Math.ceil(count / pageSize), Math.max(1, Math.trunc(query.page) || 1))
  const file = search ? section.index : listFile(section.path, page)
  return { term, category, department, search, file }
}

export function getSection(path) {
  return sections.find(s => s.path === path.toLowerCase().replace(/\/$/, ''))
}

export function sectionCount(section) {
  return __TOTALS__[sections.indexOf(section)].count
}

export function detailPath(route) {
  const id = Number(route.params.id)
  return Number.isSafeInteger(id) && id >= 0 ? detailFile(route.meta.section, id) : null
}

// Overlap the first index download with typing, without searching partial input.
export function prepareSearch(section, value) {
  if (!value.trim()) return
  json(section.index)
  startSearchWorker()
}

// Start I/O before Vue Router resolves the lazy view. Views own loading and errors.
export function preloadRoute(to) {
  if (to.meta.section) {
    const file = detailPath(to)
    if (file) json(file)
    return
  }
  const section = getSection(to.path)
  if (!section) return
  const { file, term } = listRequest(section, to.query, sectionCount(section))
  if (term) prepareSearch(section, term)
  else json(file)
  json(section.filters)
}

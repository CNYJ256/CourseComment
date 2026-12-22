// Only the active library needs a Fuse index. The worker returns positions in
// the sorted JSON, so changes to filters and page never clone the whole index.
let worker
let activeRows
let lastTerm
let lastResult
let fallback = false
let nextId = 0
const pending = new Map()

export function startSearchWorker() {
  if (worker || fallback) return
  try {
    worker = new Worker(new URL('./search.worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data: { id, indices } }) => {
      pending.get(id)?.resolve(indices)
      pending.delete(id)
    }
    worker.onerror = useFallback
  } catch {
    useFallback()
  }
}

function useFallback() {
  worker?.terminate()
  worker = null
  fallback = true
  for (const request of pending.values()) request.reject()
  pending.clear()
}

let localRows
let localSearch
async function match(rows, isMentor, term, changed) {
  startSearchWorker()
  if (worker) {
    try {
      const id = ++nextId
      return await new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject })
        worker.postMessage({ id, term, isMentor, rows: changed ? rows : undefined })
      })
    } catch {
      if (worker) useFallback()
    }
  }
  const { createSearch } = await import('./search.js')
  if (rows !== localRows) {
    localSearch = createSearch(rows, isMentor)
    localRows = rows
  }
  return localSearch(term)
}

export function searchRows(rows, isMentor, term) {
  const changed = rows !== activeRows
  if (changed || lastTerm !== term) {
    activeRows = rows
    lastTerm = term
    lastResult = match(rows, isMentor, term, changed).then(indices => indices.map(i => rows[i]))
  }
  return lastResult
}

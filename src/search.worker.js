import { createSearch } from './search.js'

let search
self.onmessage = ({ data: { rows, isMentor, term, id } }) => {
  if (rows) search = createSearch(rows, isMentor)
  self.postMessage({ id, indices: search(term) })
}

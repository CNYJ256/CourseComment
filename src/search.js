import Fuse from 'fuse.js'

export function createSearch(rows, isMentor) {
  const keys = isMentor ? ['n', 's', 'd'] : ['n', 't', 'o', 'd', 'g']
  const fuse = new Fuse(rows, { keys, threshold: 0.35, ignoreLocation: true })
  return term => {
    const words = term.split(/\s+/)
    const expression = words.length === 1 ? term : {
      $and: words.map(word => ({ $or: keys.map(field => ({ [field]: word })) }))
    }
    return fuse.search(expression).map(result => result.refIndex)
  }
}

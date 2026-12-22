import Fuse from 'fuse.js'

const abbreviations = [
  ['高等数学', '高数'], ['大学物理', '大物'], ['线性代数', '线代'],
  ['概率论与数理统计', '概统'], ['数学分析', '数分'], ['军事理论', '军理'],
  ['大学英语', '大英'], ['普通化学', '普化'], ['理论力学', '理力'],
  ['材料力学', '材力'], ['计算机网络', '计网'], ['数据结构', '数构'],
  ['马克思主义基本原理', '马原'], ['中国近现代史纲要', '史纲'],
  ['毛泽东思想和中国特色社会主义理论体系概论', '毛概'],
]

function courseNames({ n }) {
  const name = n.normalize('NFKC').replace(/[\s()]/g, '')
  const names = [name]
  for (const [full, short] of abbreviations) {
    if (name.includes(full)) names.push(name.replace(full, short))
  }
  return names
}

export function createSearch(rows, isMentor) {
  const keys = isMentor ? ['n', 's', 'd'] : ['n', 't', 'o', 'otherCodes', 'd', 'g', 'names']
  const fields = keys.map(key => key === 'names' ? { name: key, getFn: courseNames } : key)
  const fuse = new Fuse(rows, { keys: fields, threshold: 0.35, ignoreLocation: true })
  const codes = new Map()
  if (!isMentor) {
    rows.forEach((row, index) => {
      for (const code of [row.o, ...(row.otherCodes ?? [])]) {
        if (!code) continue
        const key = code.toLowerCase()
        if (!codes.has(key)) codes.set(key, new Set())
        codes.get(key).add(index)
      }
    })
  }
  return term => {
    const words = term.trim().split(/\s+/)
    const exact = words.map(word => codes.get(word.toLowerCase())).filter(Boolean)
    if (words.length === 1 && exact.length) return [...exact[0]]
    const expression = words.length === 1 ? words[0] : {
      $and: words.map(word => ({ $or: keys.map(field => ({ [field]: word })) }))
    }
    const matches = fuse.search(expression).map(result => result.refIndex)
    if (exact.length) return matches.filter(i => exact.every(set => set.has(i)))
    if (isMentor || matches.length) return matches

    // Try unlisted abbreviations in character order, only as a fallback.
    const patterns = words.map(word => /^\p{Script=Han}{2,5}$/u.test(word)
      ? new RegExp([...word].join('.{0,3}')) : null)
    if (!patterns.some(Boolean)) return matches
    rows.forEach((row, index) => {
      const values = [row.n, row.t, row.d, row.o, ...(row.otherCodes ?? []), ...(row.g ?? [])]
      if (words.every((word, i) => patterns[i]?.test(row.n) ||
          values.some(value => value?.toLowerCase().includes(word.toLowerCase())))) matches.push(index)
    })
    return matches
  }
}

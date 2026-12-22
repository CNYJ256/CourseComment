export const catalog = [
  { path: '/courses', label: '课程评价', icon: 'book', description: '同济课程与学生评价', filters: 'filter-options.min.json', index: 'courses-index.min.json', unit: '门课程' },
  { path: '/mentors', label: '导师评价', icon: 'cap', description: '全国高校导师评价档案', filters: 'mentor-filter-options.min.json', index: 'mentor-index.min.json', unit: '位导师' },
]

// Reserve the original /course/:id range for links to the community backup.
export const forumOffset = 100000
export const pageSize = 24
export const pagesPerFile = 4
const score = item => item.r * Math.log1p(item.c)
export const byCredibility = (a, b) => score(b) - score(a)
export const listFile = (path, page) => 'parts' + path + '/list/' + Math.floor((page - 1) / pagesPerFile) + '.json'
export const detailFile = (path, id) => 'parts' + path + '/detail/' + Math.floor(id / 50) + '.json'

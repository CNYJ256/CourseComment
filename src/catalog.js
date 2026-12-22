export const catalog = [
  { path: '/yourtj', label: 'YourTJ 课程', icon: 'book', description: '同济课程与学生评价', filters: 'yourtj/yourtj-filter-options.min.json', index: 'yourtj/yourtj-index.min.json', unit: '门课程' },
  { path: '/courses', label: '乌龙茶课程', icon: 'tea', description: '乌龙茶社区历史评价', filters: 'filter-options.min.json', index: 'courses-index.min.json', unit: '门课程' },
  { path: '/mentors', label: '导师评价', icon: 'cap', description: '全国高校导师评价档案', filters: 'mentor-filter-options.min.json', index: 'mentor-index.min.json', unit: '位导师' },
]

export const archive = {
  path: '/yourtj/archive', label: 'YourTJ 存档', icon: 'book',
  index: 'yourtj-legacy/yourtj-index.min.json', filters: 'yourtj-legacy/yourtj-filter-options.min.json',
}

export const pageSize = 24
export const pagesPerFile = 4
// The forum's public test thread should not lead the course recommendations.
const score = item => item.d === 'ADMIN' && item.o === 'TEST' ? -1 : item.r * Math.log1p(item.c)
export const byCredibility = (a, b) => score(b) - score(a)
export const listFile = (path, page) => 'parts' + path + '/list/' + Math.floor((page - 1) / pagesPerFile) + '.json'
export const detailFile = (path, id) => 'parts' + path + '/detail/' + Math.floor(id / 50) + '.json'
export const detailDirectory = index => index.replace('courses-index', 'course-index').replace('-index.min.json', '-detail')

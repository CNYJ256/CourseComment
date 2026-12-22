<template>
  <div class="wrap list">
    <div class="list-title">
      <Pixel :name="section.icon" />
      <h1>{{ legacy ? 'YourTJ 存档' : section.label }}</h1>
      <a v-if="isForum" href="https://f.yourtj.de/courses" target="_blank" rel="noopener noreferrer">访问 YourTJ ↗</a>
      <span v-else>{{ isMentor ? '2024 年存档' : '旧社区存档' }}</span>
    </div>
    <div v-if="isForum" class="versions">
      <RouterLink to="/yourtj">新版课程</RouterLink>
      <RouterLink to="/yourtj/archive">旧站存档</RouterLink>
      <span v-if="legacy">2026-08-09</span>
      <span v-else-if="snapshot">更新于 {{ snapshot }}</span>
    </div>
    <div class="tools">
      <SearchBar :model-value="query" :placeholder="isMentor ? '搜索导师姓名、学校、院系' : '搜索课程名、教师、课程代码'" @update:model-value="update('q', $event)" />
      <label v-if="!isForum">
        {{ isMentor ? '学校' : '分类' }}
        <select :value="category" @change="update(key, $event.target.value)">
          <option value="">全部</option>
          <option v-for="value in options[key]" :key="value">{{ value }}</option>
        </select>
      </label>
      <label>
        院系
        <select :value="department" @change="update('d', $event.target.value)">
          <option value="">全部</option>
          <option v-for="value in options.d" :key="value">{{ value }}</option>
        </select>
      </label>
    </div>
    <EmptyState v-if="loading" type="loading" />
    <EmptyState v-else-if="error" type="error" />
    <template v-else>
      <div class="list-meta">
        <span>共 {{ total.toLocaleString() }} 个结果 · 按{{ query.trim() ? '匹配度' : '可信度' }}排序</span>
        <button v-if="query || category || department" @click="router.replace({ query: {} })">清除筛选</button>
      </div>
      <EmptyState v-if="!total" type="empty" />
      <div v-else class="results">
        <RouterLink v-for="item in pageRows" :key="item.i" class="result" :class="section.icon"
          :to="{ name: detail, params: { id: item.i }, query: route.query }">
          <h2>{{ item.n }}</h2>
          <p>{{ [isMentor ? item.s : item.t, item.d].filter(Boolean).join(' · ') }}</p>
          <div class="badges">
            <span v-if="item.o">{{ item.o }}</span>
            <span v-if="item.cr">{{ item.cr }} 学分</span>
            <span v-for="tag in item.g" :key="tag">{{ tag }}</span>
          </div>
          <div class="rating-line">
            <StarRating :rating="item.r" />
            <span v-if="item.c">{{ item.c }} 条评价</span>
            <Pixel name="arrow"/>
          </div>
        </RouterLink>
      </div>
      <div v-if="pages > 1" class="pagination">
        <button class="press" :disabled="page === 1" @click="jump(page - 1)">上一页</button>
        <label>第 <input :key="page" type="number" min="1" :max="pages" :value="page" aria-label="跳到页码" @change="jump(Number($event.target.value)); $event.target.value = page" /> / {{ pages }} 页</label>
        <button class="press" :disabled="page === pages" @click="jump(page + 1)">下一页</button>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, shallowRef, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { catalog, archive, pageSize, pagesPerFile, listFile, byCredibility } from '../catalog'
import SearchBar from '../components/SearchBar.vue'
import StarRating from '../components/StarRating.vue'
import EmptyState from '../components/EmptyState.vue'
import Pixel from '../components/Pixel.vue'

const router = useRouter()
const route = useRoute()
const legacy = route.name === 'yourtj-archive'
const sections = [...catalog, archive]
const section = sections.find(c => c.path === route.path.replace(/\/$/, ''))
const count = __TOTALS__[sections.indexOf(section)].count
const snapshot = ref('')
const isForum = legacy || section.path === '/yourtj'
const isMentor = section.path === '/mentors'
const key = isMentor ? 's' : 'g'
const detail = legacy ? 'yourtj-legacy' : isMentor ? 'mentor-detail' : isForum ? 'yourtj-detail' : 'course-detail'
const rows = shallowRef([])
const options = shallowRef({})
const fuse = shallowRef()
const loading = ref(true)
const error = ref(false)
const fields = isMentor ? ['n', 's', 'd'] : ['n', 't', 'o', 'd', 'g']
const query = computed(() => String(route.query.q || ''))
const category = computed(() => isForum ? '' : route.query[key])
const department = computed(() => route.query.d)
const needsSearch = computed(() => Boolean(query.value.trim() || category.value || department.value))
const part = computed(() => {
  if (needsSearch.value) return section.index
  const num = Math.min(Math.ceil(count / pageSize), Math.max(1, Math.trunc(route.query.page) || 1))
  return listFile(section.path, num)
})

async function json(file) {
  const response = await fetch(import.meta.env.BASE_URL + 'data/' + file)
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return response.json()
}

const filters = json(section.filters)
if (isForum && !legacy) json('yourtj/snapshot.json').then(meta => { snapshot.value = meta.date }).catch(() => {})

watch(part, async (file, _, onCleanup) => {
  let stale = false
  onCleanup(() => { stale = true })
  loading.value = true
  error.value = false
  try {
    const search = file === section.index
    const [data, choices, engine] = await Promise.all([
      json(file), filters, search ? import('fuse.js') : null
    ])
    if (stale) return
    rows.value = search ? data.sort(byCredibility) : data
    options.value = choices
    fuse.value = search ? new engine.default(data, { keys: fields, threshold: 0.35, ignoreLocation: true }) : null
  } catch (err) {
    if (!stale) {
      console.error(err)
      error.value = true
    }
  } finally {
    if (!stale) loading.value = false
  }
}, { immediate: true })

const results = computed(() => {
  let items = rows.value
  const term = query.value.trim()
  if (term && fuse.value) {
    const words = term.split(/\s+/)
    const expression = words.length === 1 ? term : {
      $and: words.map(word => ({ $or: fields.map(field => ({ [field]: word })) }))
    }
    items = fuse.value.search(expression).map(r => r.item)
  }
  if (category.value) items = items.filter(c => isMentor ? c.s === category.value : c.g?.includes(category.value))
  if (department.value) items = items.filter(c => c.d === department.value)
  return items
})
const total = computed(() => needsSearch.value ? results.value.length : count)
const pages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))
const clamp = n => Math.min(pages.value, Math.max(1, Math.trunc(n) || 1))
const page = computed(() => clamp(route.query.page))
const pageRows = computed(() => {
  const offset = needsSearch.value ? page.value - 1 : (page.value - 1) % pagesPerFile
  return results.value.slice(offset * pageSize, (offset + 1) * pageSize)
})
function update(field, value) {
  router.replace({ query: { ...route.query, page: undefined, [field]: value || undefined } })
}
function jump(value) {
  update('page', clamp(value))
  window.scrollTo(0, 0)
}
</script>

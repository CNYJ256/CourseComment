<template>
  <header class="site-header">
    <div class="wrap toolbar">
      <RouterLink class="brand" to="/"><img src="/cat.svg" alt="" width="44" height="40">CNYJ的选课</RouterLink>
      <nav aria-label="主导航">
        <RouterLink to="/">首页</RouterLink>
        <RouterLink v-for="c in catalog" :key="c.path" :to="c.path" :class="{ selected: active === c }">{{ c.label }}</RouterLink>
      </nav>
      <a class="github" href="https://github.com/CNYJ256/CourseComment" target="_blank" rel="noopener noreferrer" aria-label="GitHub 项目仓库">
        <svg viewBox="0 0 16 16" width="21" height="21" fill="currentColor" aria-hidden="true">
          <path d="M8 0A8 8 0 0 0 5.47 15.59c.4.07.55-.17.55-.39v-1.49c-2.23.48-2.7-.95-2.7-.95-.36-.93-.9-1.17-.9-1.17-.72-.5.06-.49.06-.49.8.06 1.22.83 1.22.83.71 1.22 1.87.87 2.33.67.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.88.31-1.59.82-2.15-.08-.2-.35-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.43 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.74.54 1.49v2.18c0 .22.15.47.55.39A8 8 0 0 0 8 0Z"/>
        </svg>GitHub
      </a>
    </div>
  </header>
  <main :class="{ inner: route.path !== '/' }">
    <router-view :key="route.path" />
  </main>
  <footer class="wrap end">
    <span>© CNYJ的选课</span>
    <button v-if="route.path === '/'" @click="about.showModal()">数据来源与许可</button>
    <a href="https://github.com/CNYJ256/CourseComment/issues" target="_blank" rel="noopener noreferrer">问题反馈 ↗</a>
  </footer>
  <dialog v-if="route.path === '/'" ref="about" aria-labelledby="about-title" @click.self="about.close()" @close="clearSource">
    <div>
      <h2 id="about-title">数据来源与许可</h2>
      <p>本站为非商业查询工具。课程和导师评价反映作者个人体验，仅供参考。</p>
      <p>课程评价来自 <a href="https://f.yourtj.de/courses">YourTJ</a> 和乌龙茶社区备份。本站合并了同一教师的同名课程，去除重复评价，整理了字段与排版，省略了正文中的来源站名和链接。</p>
      <p v-if="source"><a :href="'https://f.yourtj.de/courses/' + source">查看这条评价的原课程页面 ↗</a></p>
      <p>论坛评价保留公开署名。根据<a href="https://f.yourtj.de/terms">服务条款</a>，适用 <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>，请署名、标明修改、非商业使用并以相同许可分享改编内容。</p>
      <p>导师评价来自 2024 年存档。数据库许可见 <a href="https://github.com/CNYJ256/CourseComment/blob/main/LICENSE-DATA">LICENSE-DATA</a>。</p>
      <p>标题字体为 <a href="https://github.com/TakWolf/fusion-pixel-font">缝合像素字体</a>（SIL OFL 1.1）。</p>
      <button class="press" @click="about.close()">关闭</button>
    </div>
  </dialog>
</template>

<script setup>
import { computed, ref, watchEffect, watchPostEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { catalog } from './catalog'
const route = useRoute()
const router = useRouter()
const about = ref()
const source = computed(() => /^\d+$/.test(route.query.source) ? route.query.source : null)
watchPostEffect(() => {
  if (source.value) about.value?.showModal()
})
function clearSource() {
  if (source.value && route.path === '/') router.replace({ query: { ...route.query, source: undefined } })
}
const active = computed(() => catalog.find(c => route.path.startsWith(c.path.replace(/s$/, ''))))
watchEffect(() => { document.title = (active.value ? active.value.label + ' · ' : '') + 'CNYJ的选课' })
</script>

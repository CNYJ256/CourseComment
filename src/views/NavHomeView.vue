<template>
  <section class="hero">
    <div class="wrap">
      <div class="hero-copy">
        <h1>CNYJ的选课<svg viewBox="0 0 38 32" aria-hidden="true">
          <path fill="#fff" d="M9 7h5v7h7v5h-7v7H9v-7H2v-5h7zM26 0h3v5h5v3h-5v5h-3V8h-5V5h5zM25 23h3v3h3v3h-3v3h-3v-3h-3v-3h3z"/>
          <path fill="#ffd24b" d="M10 9h3v6h6v3h-6v6h-3v-6H4v-3h6z"/>
        </svg></h1>
        <p>查课程，找导师，看看同学们怎么说。</p>
        <form role="search" @submit.prevent="search">
          <select v-model="selected" aria-label="搜索范围">
            <option v-for="(item,i) in catalog" :key="item.path" :value="i">{{ ['YourTJ', '乌龙茶', '导师'][i] }}</option>
          </select>
          <input v-model="query" :aria-label="placeholder" :placeholder="placeholder" type="search"
            @input="prepareSearch(catalog[selected], $event.target.value)" />
          <button type="submit" aria-label="搜索"><Pixel name="search"/><span>搜索</span></button>
        </form>
      </div>
    </div>
  </section>
  <section class="wrap libraries">
    <div class="section-title">
      <Pixel name="star"/><h2>探索资料库</h2><i></i>
      <Pixel v-for="n in 3" :key="n" name="heart"/>
    </div>
    <div class="tiles">
      <RouterLink v-for="(item, i) in catalog" :key="item.path" :to="item.path" class="tile" :class="item.icon">
        <div class="tile-top">
          <Pixel :name="item.icon"/>
          <div><h3>{{ item.label }}</h3><p>{{ item.description }}</p></div>
        </div>
        <div class="tile-bottom">
          <span><b>{{ format(totals[i].count) }}</b> {{ item.unit }}</span>
          <span><b>{{ format(totals[i].reviews) }}</b> 条评价</span>
          <Pixel name="arrow"/>
        </div>
      </RouterLink>
    </div>
  </section>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { catalog } from '../catalog'
import { prepareSearch } from '../data'
import Pixel from '../components/Pixel.vue'

const totals = __TOTALS__
const format = n => n.toLocaleString('zh-CN')
const selected = ref(0)
const query = ref('')
const placeholder = computed(() => selected.value === 2 ? '搜导师、学校或院系' : '搜课程名、教师或代码')
const router = useRouter()
function search() {
  router.push({ path: catalog[selected.value].path, query: { q: query.value.trim() || undefined } })
}
</script>

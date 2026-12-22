<template>
  <div class="space-y-3">
    <div v-for="(review, index) in reviews.slice(0, limit)" :key="index" v-memo="[review]">
      <slot :review="review" />
    </div>
    <button v-if="limit < reviews.length" ref="more" class="press" type="button" @click="limit += batch">
      加载更多评价（剩余 {{ reviews.length - limit }} 条）
    </button>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'

defineProps({ reviews: { type: Array, required: true } })
const batch = 10
const limit = ref(batch)
const more = ref(null)

// Reobserve after appending a batch, even if the button never left the viewport.
watch([more, limit], ([button], _, onCleanup) => {
  if (!button || !window.IntersectionObserver) return
  const observer = new IntersectionObserver(entries => {
    if (entries.at(-1).isIntersecting) limit.value += batch
  }, { rootMargin: '400px' })
  observer.observe(button)
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })
</script>

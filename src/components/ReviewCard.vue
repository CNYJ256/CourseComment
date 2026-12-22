<template>
  <div class="bg-white border border-gray-200 rounded-xl p-4">
    <!-- Row 1: Rating, score badge, semester -->
    <div class="flex items-center gap-2 mb-2">
      <StarRating :rating="review.r" :show-numeric="false" />
      <span
        v-if="review.s"
        class="inline-block text-xs font-medium px-2 py-0.5 rounded"
        :class="scoreBadgeClass(review.s)"
      >
        {{ review.s }}
      </span>
      <span
        v-if="review.se"
        class="inline-block text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded"
      >
        {{ review.se }}
      </span>
    </div>

    <!-- Row 2: Comment -->
    <div v-if="review.source" class="text-sm text-gray-700 prose mb-3" v-html="comment"></div>
    <p
      v-else-if="review.c"
      class="text-sm text-gray-700 whitespace-pre-wrap mb-3"
    >
      {{ review.c }}
    </p>

    <!-- Row 3: Approves + created time -->
    <div class="flex items-center justify-between text-xs text-gray-400">
      <span>👍 {{ review.a ?? 0 }}</span>
      <span>{{ date }}</span>
    </div>
    <p v-if="review.source" class="credit">
      {{ review.by }} · CC BY-NC-SA 4.0 · 排版已调整 ·
      <RouterLink :to="{ path: '/', query: { source: review.source } }">首页数据来源与许可</RouterLink>
    </p>
  </div>
</template>

<script setup>
import StarRating from './StarRating.vue'
import { computed } from 'vue'
import { marked } from 'marked'
import DOMPurify from 'dompurify'

const props = defineProps({
  review: {
    type: Object,
    required: true,
  },
})

const date = computed(() => new Date((props.review.ca + 8 * 3600) * 1000).toISOString().slice(0, 10))
const comment = computed(() => DOMPurify.sanitize(marked.parse(props.review.c), {
  ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'a', 'blockquote', 'code', 'pre', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
  ALLOWED_ATTR: ['href'],
  ALLOW_DATA_ATTR: false,
}))

function scoreBadgeClass(score) {
  const map = {
    '优': 'bg-green-50 text-green-700',
    '良': 'bg-blue-50 text-blue-700',
    '中': 'bg-yellow-50 text-yellow-700',
    '及格': 'bg-orange-50 text-orange-700',
    '不及格': 'bg-red-50 text-red-700',
  }
  return map[score] || 'bg-gray-100 text-gray-500'
}
</script>

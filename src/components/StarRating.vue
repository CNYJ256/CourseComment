<template>
  <span v-if="!rating" class="text-gray-400 text-sm">暂无评价</span>
  <span v-else class="stars" :aria-label="rating.toFixed(1) + ' 分'">
    <span aria-hidden="true">★★★★★<i :style="{width: Math.min(rating * 20, 100) + '%'}">★★★★★</i></span>
    <b v-if="showNumeric">{{ rating.toFixed(1) }}</b>
  </span>
</template>

<script setup>
defineProps({
  rating: Number,
  showNumeric: { type: Boolean, default: true },
})
</script>

<style scoped>
.stars { display: inline-flex; align-items: center; gap: 7px; font-size: 14px }
.stars > span { position: relative; font: 18px/1 Arial,sans-serif; color: #dedeea; letter-spacing: 1px }
i { position: absolute; inset: 0; overflow: hidden; font-style: normal; color: #ffb524 }
</style>

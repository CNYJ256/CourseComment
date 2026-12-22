<template>
  <div class="max-w-3xl mx-auto px-4 py-6">
    <!-- Loading state -->
    <div v-if="loading">
      <EmptyState type="loading" />
    </div>

    <!-- Fetch error state -->
    <div v-else-if="fetchError">
      <EmptyState type="error" />
    </div>

    <!-- Course not found -->
    <div v-else-if="!course">
      <EmptyState type="error" message="课程不存在" />
    </div>

    <!-- Course found -->
    <div v-else>
      <CourseHeader :course="course" @back="router.push({ name: 'home', query: route.query })" />

      <!-- Reviews section -->
      <div v-if="sortedReviews.length > 0" class="mt-8">
        <h2 class="text-lg font-semibold text-gray-900 mb-4">
          评价 ({{ sortedReviews.length }})
        </h2>
        <ReviewList :reviews="sortedReviews" v-slot="{ review }">
          <ReviewCard :review="review" />
        </ReviewList>
      </div>

      <div v-else class="mt-8">
        <EmptyState type="empty" message="暂无评价" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { useDetail } from '../useDetail'
import ReviewList from '../components/ReviewList.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CourseHeader from '../components/CourseHeader.vue'
import ReviewCard from '../components/ReviewCard.vue'
import EmptyState from '../components/EmptyState.vue'

const route = useRoute()
const router = useRouter()

const { item: course, loading, fetchError } = useDetail(route)

const sortedReviews = computed(() => {
  const rv = course.value?.rv
  if (!rv || rv.length === 0) return []
  return [...rv].sort((a, b) => {
    if (a.ca < b.ca) return 1
    if (a.ca > b.ca) return -1
    return 0
  })
})
</script>

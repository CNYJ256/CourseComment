import { ref, shallowRef } from 'vue'
import { detailPath, json } from './data.js'

export function useDetail(route) {
  const item = shallowRef(null)
  const loading = ref(true)
  const fetchError = ref(false)
  const id = Number(route.params.id)
  const file = detailPath(route)
  if (!file) {
    fetchError.value = true
    loading.value = false
  } else {
    json(file).then(data => {
      item.value = data[id] ?? null
    }).catch(() => {
      fetchError.value = true
    }).finally(() => {
      loading.value = false
    })
  }
  return { item, loading, fetchError, id }
}

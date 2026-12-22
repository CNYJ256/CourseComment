import { createRouter, createWebHashHistory } from 'vue-router'
import { preloadRoute } from '../data'
import NavHomeView from '../views/NavHomeView.vue'
const CatalogView = () => import('../views/CatalogView.vue')

const routes = [
  {
    path: '/',
    name: 'nav-home',
    component: NavHomeView,
  },
  {
    path: '/courses',
    name: 'home',
    component: CatalogView,
  },
  {
    path: '/course/:id',
    name: 'course-detail',
    meta: { section: '/courses' },
    component: () => import('../views/CourseDetailView.vue'),
  },
  {
    path: '/mentors',
    name: 'mentor-list',
    component: CatalogView,
  },
  {
    path: '/mentor/:id',
    name: 'mentor-detail',
    meta: { section: '/mentors' },
    component: () => import('../views/MentorDetailView.vue'),
  },
  {
    path: '/yourtj',
    name: 'yourtj-list',
    component: CatalogView,
  },
  {
    path: '/yourtj/archive',
    name: 'yourtj-archive',
    component: CatalogView,
  },
  {
    path: '/yourtj/course/:id',
    name: 'yourtj-legacy',
    meta: { section: '/yourtj/archive' },
    component: () => import('../views/YourTJDetailView.vue'),
  },
  {
    path: '/yourtj/forum/:id',
    name: 'yourtj-detail',
    meta: { section: '/yourtj' },
    component: () => import('../views/YourTJDetailView.vue'),
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('../views/NotFoundView.vue'),
  },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior(to, from, saved) { return saved || (to.path === from.path ? false : { top: 0 }) },
})

router.beforeEach(preloadRoute)

export default router

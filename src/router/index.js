import { createRouter, createWebHashHistory } from 'vue-router'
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
    component: () => import('../views/YourTJDetailView.vue'),
  },
  {
    path: '/yourtj/forum/:id',
    name: 'yourtj-detail',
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

export default router

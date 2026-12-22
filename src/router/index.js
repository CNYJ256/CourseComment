import { createRouter, createWebHashHistory } from 'vue-router'
import { preloadRoute } from '../data'
import { forumOffset } from '../catalog'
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
  // Bookmarks only. Retired snapshot IDs do not identify current courses.
  { path: '/yourtj', redirect: '/courses' },
  { path: '/yourtj/archive', redirect: '/courses' },
  { path: '/yourtj/course/:id', redirect: '/courses' },
  {
    path: '/yourtj/forum/:id(\\d+)',
    redirect: to => '/course/' + (forumOffset + Number(to.params.id)),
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

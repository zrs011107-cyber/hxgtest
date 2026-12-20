import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'

export default createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', component: HomeView },
    { path: '/new-page', name: 'match-girl', component: () => import('@/views/NewPageView.vue') },
    { path: '/wolf', name: 'wolf-story', component: () => import('@/views/WolfView.vue') },
  ],
})

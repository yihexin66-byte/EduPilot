import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import AppLayout from '@/layouts/AppLayout.vue'
import AuthLayout from '@/layouts/AuthLayout.vue'
import { useAuthStore } from '@/stores/auth'

/**
 * EduPilot 路由总表
 * 分为两大类：
 * 1. 公开页面（/login、/register）：使用 AuthLayout
 * 2. 登录后的内部应用页面（/app/*）：使用 AppLayout，所有页面均标记 requiresAuth: true
 */
const routes: RouteRecordRaw[] = [
  // 根路径默认进入学习首页（Phase 2 接入认证守卫后，未登录会自动跳转 /login）
  {
    path: '/',
    redirect: '/app/dashboard',
  },

  // ==================== 公开认证路由 ====================
  {
    path: '/',
    component: AuthLayout,
    children: [
      {
        path: 'login',
        name: 'login',
        component: () => import('@/pages/auth/LoginPage.vue'),
        meta: {
          title: '登录',
          requiresAuth: false,
        },
      },
      {
        path: 'register',
        name: 'register',
        component: () => import('@/pages/auth/RegisterPage.vue'),
        meta: {
          title: '注册',
          requiresAuth: false,
        },
      },
    ],
  },

  // ==================== 登录后内部应用路由 ====================
  {
    path: '/app',
    component: AppLayout,
    redirect: '/app/dashboard',
    meta: {
      requiresAuth: true,
    },
    children: [
      {
        path: 'dashboard',
        name: 'dashboard',
        component: () => import('@/pages/dashboard/DashboardPage.vue'),
        meta: {
          title: '学习概览',
          subtitle: '学习总览与近期进度',
          requiresAuth: true,
          navKey: 'dashboard',
        },
      },
      {
        path: 'courses',
        name: 'courses',
        component: () => import('@/pages/courses/CoursesPage.vue'),
        meta: {
          title: '我的课程',
          subtitle: '管理全部学习课程与章节进度',
          requiresAuth: true,
          navKey: 'courses',
        },
      },
      {
        path: 'courses/create',
        name: 'course-create',
        component: () => import('@/pages/courses/CourseCreatePage.vue'),
        meta: {
          title: 'AI 课程工坊',
          subtitle: '根据学习目标智能生成结构化课程',
          requiresAuth: true,
          navKey: 'courses',
        },
      },
      {
        path: 'courses/:id',
        name: 'course-detail',
        component: () => import('@/pages/courses/CourseDetailPage.vue'),
        meta: {
          title: '课程详情',
          subtitle: '查看课程介绍与章节目录',
          requiresAuth: true,
          navKey: 'courses',
        },
      },
      {
        path: 'lessons/:id',
        name: 'lesson-learn',
        component: () => import('@/pages/courses/LessonLearnPage.vue'),
        meta: {
          title: '章节学习',
          subtitle: '沉浸式章节学习与练习',
          requiresAuth: true,
          navKey: 'courses',
        },
      },
      {
        path: 'assistant',
        name: 'assistant',
        component: () => import('@/pages/assistant/AssistantPage.vue'),
        meta: {
          title: 'AI 助教',
          subtitle: '结合课程上下文的专属智能助教',
          requiresAuth: true,
          navKey: 'assistant',
        },
      },
      {
        path: 'quizzes',
        name: 'quizzes',
        component: () => import('@/pages/quizzes/QuizzesPage.vue'),
        meta: {
          title: '智能测验',
          subtitle: '章节自测题库与错题复盘',
          requiresAuth: true,
          navKey: 'quizzes',
        },
      },
      {
        path: 'quizzes/:id',
        name: 'quiz-detail',
        component: () => import('@/pages/quizzes/QuizDetailPage.vue'),
        meta: {
          title: '章节自测',
          subtitle: '单人自测答题与解析',
          requiresAuth: true,
          navKey: 'quizzes',
        },
      },
      {
        path: 'analytics',
        name: 'analytics',
        component: () => import('@/pages/analytics/AnalyticsPage.vue'),
        meta: {
          title: '学习分析',
          subtitle: '学习趋势、完成率与测验表现',
          requiresAuth: true,
          navKey: 'analytics',
        },
      },
      {
        path: 'settings',
        name: 'settings',
        component: () => import('@/pages/settings/SettingsPage.vue'),
        meta: {
          title: '个人设置',
          subtitle: '个人资料与账号管理',
          requiresAuth: true,
          navKey: 'settings',
        },
      },
    ],
  },

  // ==================== 404 兜底路由 ====================
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/pages/NotFoundPage.vue'),
    meta: {
      title: '页面不存在',
      requiresAuth: false,
    },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  // 切换路由时自动滚动回页面顶部
  scrollBehavior() {
    return { top: 0 }
  },
})

/**
 * 全局前置路由守卫（Phase 2 正式启用登录状态检查）
 * 1. 先恢复 Supabase Auth 本地会话状态（保证刷新页面不丢失登录态）
 * 2. 未登录访问 requiresAuth 页面时，统一拦截跳转至 /login，并携带 redirect 参数
 * 3. 已登录用户访问 /login 或 /register 时，直接进入 /app/dashboard
 */
router.beforeEach(async (to) => {
  const pageTitle = to.meta.title
  document.title = pageTitle
    ? `${pageTitle} · EduPilot`
    : 'EduPilot — AI 智能学习伴侣'

  const authStore = useAuthStore()
  await authStore.initializeAuth()

  const requiresAuth = to.matched.some((record) => record.meta.requiresAuth)

  if (requiresAuth && !authStore.isAuthenticated) {
    return {
      path: '/login',
      query: { redirect: to.fullPath },
    }
  }

  if ((to.path === '/login' || to.path === '/register') && authStore.isAuthenticated) {
    return { path: '/app/dashboard' }
  }

  return true
})

export default router

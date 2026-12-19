import type { Component } from 'vue'

/**
 * 左侧导航栏菜单项定义
 */
export interface NavItem {
  /** 唯一标识，用于匹配当前路由高亮 */
  key: 'dashboard' | 'courses' | 'assistant' | 'quizzes' | 'analytics' | 'settings'
  /** 菜单显示名称（英文导航名称与产品规划保持一致） */
  label: string
  /** 中文辅助说明，用于快捷搜索提示 */
  description: string
  /** 目标路由路径 */
  to: string
  /** Lucide 图标组件 */
  icon: Component
}

/**
 * 扩展 Vue Router 的 RouteMeta 类型，提供类型安全的页面元信息
 */
declare module 'vue-router' {
  interface RouteMeta {
    /** 顶部工具栏与浏览器标签页显示的页面标题 */
    title?: string
    /** 页面副标题说明 */
    subtitle?: string
    /** 是否需要登录才能访问（Phase 2 接入 Supabase Auth 后正式拦截） */
    requiresAuth?: boolean
    /** 对应的左侧导航高亮 key */
    navKey?: NavItem['key']
  }
}

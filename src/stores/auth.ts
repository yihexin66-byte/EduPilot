import type { Session, User } from '@supabase/supabase-js'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import {
  fetchOrEnsureProfile,
  fetchSession,
  signInWithEmail,
  signOutAccount,
  signUpWithEmail,
  updateMyProfile,
  type SignUpParams,
  type SignUpResult,
  type UpdateProfileParams,
} from '@/services/auth'
import type { Profile } from '@/types/models'

/**
 * 全局用户认证与个人资料状态管理（Pinia）
 * 统一服务于：路由守卫、AppLayout 顶栏、登录注册页与个人设置页
 */
export const useAuthStore = defineStore('auth', () => {
  const session = ref<Session | null>(null)
  const user = ref<User | null>(null)
  const profile = ref<Profile | null>(null)
  const initialized = ref(false)
  const loading = ref(false)

  /** 防止多个路由钩子并发重复初始化 */
  let initPromise: Promise<void> | null = null
  let authListenerRegistered = false

  const isAuthenticated = computed(() => Boolean(session.value && user.value))

  const displayName = computed(() => {
    if (profile.value?.display_name) return profile.value.display_name
    const metaName = user.value?.user_metadata?.display_name
    if (typeof metaName === 'string' && metaName.trim()) return metaName.trim()
    if (user.value?.email) return user.value.email.split('@')[0] ?? '学习者'
    return '未登录'
  })

  const avatarUrl = computed(() => profile.value?.avatar_url ?? '')
  const email = computed(() => user.value?.email ?? '')

  /** 加载当前登录用户的 profiles 记录 */
  async function loadProfile(currentUser: User | null) {
    if (!currentUser) {
      profile.value = null
      return
    }
    try {
      profile.value = await fetchOrEnsureProfile(currentUser)
    } catch {
      // 即使数据库表尚未初始化，也不阻塞用户看到清晰提示
      profile.value = null
    }
  }

  /**
   * 应用启动时恢复登录状态，并订阅 Supabase Auth 会话变更事件
   * 刷新页面后能够自动保持登录状态
   */
  async function initializeAuth(): Promise<void> {
    if (initialized.value) return
    if (initPromise) return initPromise

    initPromise = (async () => {
      if (!isSupabaseConfigured || !supabase) {
        session.value = null
        user.value = null
        profile.value = null
        initialized.value = true
        return
      }

      loading.value = true
      try {
        const currentSession = await fetchSession()
        session.value = currentSession
        user.value = currentSession?.user ?? null
        await loadProfile(user.value)

        // 只注册一次认证状态监听器
        if (!authListenerRegistered) {
          authListenerRegistered = true
          supabase.auth.onAuthStateChange((_event, nextSession) => {
            session.value = nextSession
            user.value = nextSession?.user ?? null
            // 避免在 onAuthStateChange 回调中同步阻塞 Supabase 内部锁，延后微任务加载资料
            window.setTimeout(() => {
              void loadProfile(nextSession?.user ?? null)
            }, 0)
          })
        }
      } finally {
        loading.value = false
        initialized.value = true
      }
    })()

    return initPromise
  }

  async function login(emailInput: string, password: string): Promise<void> {
    const nextSession = await signInWithEmail(emailInput, password)
    session.value = nextSession
    user.value = nextSession.user
    await loadProfile(nextSession.user)
  }

  async function register(params: SignUpParams): Promise<SignUpResult> {
    const result = await signUpWithEmail(params)
    if (result.session && result.user) {
      session.value = result.session
      user.value = result.user
      await loadProfile(result.user)
    }
    return result
  }

  async function logout(): Promise<void> {
    await signOutAccount()
    session.value = null
    user.value = null
    profile.value = null
  }

  async function refreshProfile(): Promise<void> {
    if (!user.value) return
    profile.value = await fetchOrEnsureProfile(user.value)
  }

  async function saveProfile(payload: UpdateProfileParams): Promise<Profile> {
    if (!user.value) {
      throw new Error('请先登录后再修改个人资料。')
    }
    const updated = await updateMyProfile(user.value.id, payload)
    profile.value = updated
    return updated
  }

  return {
    session,
    user,
    profile,
    initialized,
    loading,
    isAuthenticated,
    displayName,
    avatarUrl,
    email,
    initializeAuth,
    login,
    register,
    logout,
    refreshProfile,
    saveProfile,
  }
})

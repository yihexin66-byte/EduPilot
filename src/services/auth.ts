import type { Session, User } from '@supabase/supabase-js'
import { requireSupabase, supabase } from '@/lib/supabase'
import type { Profile } from '@/types/models'

export interface SignUpParams {
  email: string
  password: string
  displayName: string
}

export interface SignUpResult {
  user: User | null
  session: Session | null
  /** 若 Supabase 开启了邮箱验证（Confirm email），注册后 session 为空，需要提示用户查收邮件 */
  needsEmailConfirmation: boolean
}

export interface UpdateProfileParams {
  display_name: string
  avatar_url: string | null
}

/**
 * 将 Supabase Auth 常见英文错误翻译为通俗中文提示，提升用户体验
 */
export function translateAuthError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? '')
  const lower = message.toLowerCase()

  if (lower.includes('invalid login credentials')) {
    return '邮箱或密码不正确，请核对后重试。'
  }
  if (lower.includes('email not confirmed')) {
    return '该邮箱尚未完成验证。请先前往邮箱点击确认链接，或在 Supabase 控制台关闭 Confirm email 后重试。'
  }
  if (lower.includes('user already registered')) {
    return '该邮箱已注册，请直接前往登录页面。'
  }
  if (lower.includes('password should be at least')) {
    return '密码长度不足，请设置至少 6 位字符。'
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return '请求过于频繁，请稍等片刻再试。'
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return '网络连接失败，请检查网络以及 .env.local 中的 VITE_SUPABASE_URL 是否正确。'
  }
  if (lower.includes('row-level security') || lower.includes('permission denied')) {
    return '数据库权限校验未通过，请确认已在 Supabase SQL Editor 执行初始化 SQL 与 RLS 策略。'
  }

  return message || '操作失败，请稍后重试。'
}

/** 获取当前浏览器保存的登录会话 */
export async function fetchSession(): Promise<Session | null> {
  if (!supabase) return null
  const { data, error } = await supabase.auth.getSession()
  if (error) {
    throw new Error(translateAuthError(error))
  }
  return data.session
}

/** 邮箱 + 密码登录 */
export async function signInWithEmail(email: string, password: string): Promise<Session> {
  const client = requireSupabase()
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  })

  if (error) {
    throw new Error(translateAuthError(error))
  }
  if (!data.session) {
    throw new Error('登录未返回有效会话，请重试。')
  }
  return data.session
}

/** 邮箱 + 密码注册，同时将昵称写入 user_metadata 供数据库触发器自动写入 profiles */
export async function signUpWithEmail(params: SignUpParams): Promise<SignUpResult> {
  const client = requireSupabase()
  const { data, error } = await client.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      data: {
        display_name: params.displayName.trim(),
      },
    },
  })

  if (error) {
    throw new Error(translateAuthError(error))
  }

  return {
    user: data.user,
    session: data.session,
    needsEmailConfirmation: Boolean(data.user && !data.session),
  }
}

/** 安全退出登录 */
export async function signOutAccount(): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.auth.signOut()
  if (error) {
    throw new Error(translateAuthError(error))
  }
}

/**
 * 读取当前用户在 profiles 表中的个人资料
 * 若因历史账号尚未触发触发器导致无记录，则自动为本人补建一条默认资料（受 profiles_insert_own RLS 保护）
 */
export async function fetchOrEnsureProfile(user: User): Promise<Profile> {
  const client = requireSupabase()

  const { data, error } = await client
    .from('profiles')
    .select('id, display_name, avatar_url, created_at, updated_at')
    .eq('id', user.id)
    .maybeSingle<Profile>()

  if (error) {
    throw new Error(translateAuthError(error))
  }

  if (data) {
    return data
  }

  // 兜底自动创建本人资料记录
  const fallbackName =
    (typeof user.user_metadata?.display_name === 'string' &&
      user.user_metadata.display_name.trim()) ||
    user.email?.split('@')[0] ||
    'EduPilot 学习者'

  const { data: created, error: insertError } = await client
    .from('profiles')
    .insert({
      id: user.id,
      display_name: fallbackName,
      avatar_url: null,
    })
    .select('id, display_name, avatar_url, created_at, updated_at')
    .single<Profile>()

  if (insertError) {
    throw new Error(translateAuthError(insertError))
  }

  return created
}

/** 更新当前用户的个人资料（仅能修改本人 id 对应的 profiles 记录） */
export async function updateMyProfile(
  userId: string,
  payload: UpdateProfileParams,
): Promise<Profile> {
  const client = requireSupabase()

  const { data, error } = await client
    .from('profiles')
    .update({
      display_name: payload.display_name.trim(),
      avatar_url: payload.avatar_url?.trim() || null,
    })
    .eq('id', userId)
    .select('id, display_name, avatar_url, created_at, updated_at')
    .single<Profile>()

  if (error) {
    throw new Error(translateAuthError(error))
  }

  return data
}

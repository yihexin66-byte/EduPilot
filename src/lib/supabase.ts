import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Supabase 客户端初始化模块
 * 安全原则：
 * 1. 前端仅允许使用 Publishable Key（或旧称 Anon Key），严禁配置 Service Role / Secret Key。
 * 2. 数据隔离完全依靠 PostgreSQL 的 RLS 策略保障，而不是靠隐藏前端按钮。
 * 3. 若开发者尚未配置 .env.local，不会直接抛出白屏错误，而是由界面给出清晰的配置指引。
 */

const rawUrl = ((import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '')
  .replace(/\/rest\/v1\/?$/i, '')
  .replace(/\/+$/, '')
// 优先读取规范名称 VITE_SUPABASE_PUBLISHABLE_KEY，兼容常见别名 VITE_SUPABASE_ANON_KEY
const rawKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  ''

function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

/** 是否已正确配置 Supabase 环境变量 */
export const isSupabaseConfigured = isValidHttpUrl(rawUrl) && rawKey.length > 0

/** 未配置时的友好提示文案 */
export const supabaseConfigHint =
  '尚未检测到有效的 Supabase 环境变量。请参考 docs/database-setup.md，复制 .env.example 为 .env.local 并填写 VITE_SUPABASE_URL 和 VITE_SUPABASE_PUBLISHABLE_KEY，然后重启 npm run dev。'

/** 全局共享的 Supabase 客户端实例（未配置时为 null） */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl, rawKey, {
      auth: {
        // 自动持久化登录状态到 localStorage，并在令牌过期前静默刷新
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

/**
 * 获取已就绪的 Supabase 客户端；未配置时抛出清晰中文错误
 */
export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(supabaseConfigHint)
  }
  return supabase
}

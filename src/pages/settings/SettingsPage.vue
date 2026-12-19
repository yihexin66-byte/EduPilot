<script setup lang="ts">
import { Check, Loader2, LogOut, RefreshCw, ShieldCheck, User } from 'lucide-vue-next'
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import StateError from '@/components/common/StateError.vue'
import DefaultAvatar from '@/components/common/DefaultAvatar.vue'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import { formatDate, formatShortDateTime } from '@/utils/format'
import { isValidOptionalHttpUrl } from '@/utils/validators'

const router = useRouter()
const authStore = useAuthStore()
const toast = useToastStore()

const displayName = ref('')
const avatarUrl = ref('')
const saving = ref(false)
const signingOut = ref(false)
const loadError = ref('')
const avatarLoadError = ref(false)

/** 将 store 中最新的真实个人资料同步到表单输入框 */
function syncFormFromStore() {
  displayName.value = authStore.displayName
  avatarUrl.value = authStore.avatarUrl
  avatarLoadError.value = false
}

watch(
  () => authStore.profile,
  () => {
    syncFormFromStore()
  },
  { immediate: true },
)

async function handleReloadProfile() {
  loadError.value = ''
  try {
    await authStore.refreshProfile()
    syncFormFromStore()
    toast.success('已重新同步最新个人资料')
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : '读取个人资料失败'
  }
}

/**
 * 保存个人资料到 Supabase profiles 表（严格受 RLS profiles_update_own 保护）
 */
async function handleSaveProfile() {
  const trimmedName = displayName.value.trim()
  if (trimmedName.length < 2) {
    toast.warning('用户昵称至少需要 2 个字符。')
    return
  }

  const trimmedAvatar = avatarUrl.value.trim()
  if (!isValidOptionalHttpUrl(trimmedAvatar)) {
    toast.warning('请输入合法的 http:// 或 https:// 头像链接，或留空使用默认首字头像。')
    return
  }

  saving.value = true
  try {
    await authStore.saveProfile({
      display_name: trimmedName,
      avatar_url: trimmedAvatar || null,
    })
    toast.success('个人资料已成功保存到数据库！')
  } catch (err) {
    toast.error(err instanceof Error ? err.message : '保存资料失败，请重试。')
  } finally {
    saving.value = false
  }
}

/** 退出当前登录会话并跳回 /login */
async function handleSignOut() {
  signingOut.value = true
  try {
    await authStore.logout()
    toast.info('已安全退出登录')
    await router.replace('/login')
  } catch (err) {
    toast.error(err instanceof Error ? err.message : '退出登录失败，请重试。')
  } finally {
    signingOut.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-6">
    <!-- 若 profiles 读取失败（例如尚未在 SQL Editor 建表），提供重试入口 -->
    <StateError
      v-if="loadError"
      title="未能读取个人资料"
      :message="loadError"
      retry-label="重新读取资料"
      @retry="handleReloadProfile"
    />

    <!-- 个人资料编辑卡片 -->
    <section class="ep-card p-6 sm:p-7">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div class="flex items-center gap-2.5">
          <User class="h-4 w-4 text-indigo-600" />
          <div>
            <h2 class="text-base font-semibold text-slate-900">个人资料</h2>
            <p class="text-xs text-slate-500">
              实时读写 PostgreSQL <code class="font-mono">profiles</code> 表，受 Supabase RLS 保护
            </p>
          </div>
        </div>

        <button
          type="button"
          class="ep-btn-secondary !px-2.5 !py-1.5 text-xs"
          @click="handleReloadProfile"
        >
          <RefreshCw class="h-3.5 w-3.5" />
          <span>刷新资料</span>
        </button>
      </div>

      <form class="mt-6 space-y-6" @submit.prevent="handleSaveProfile">
        <!-- 头像实时预览 -->
        <div class="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div
            class="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full shadow-[0_8px_20px_-6px_rgba(37,99,235,0.35)] ring-4 ring-white/80"
          >
            <img
              v-if="avatarUrl.trim() && !avatarLoadError"
              :src="avatarUrl.trim()"
              alt="用户头像预览"
              class="h-full w-full object-cover"
              @error="avatarLoadError = true"
              @load="avatarLoadError = false"
            />
            <DefaultAvatar v-else />
          </div>

          <div class="flex-1 space-y-1.5">
            <label for="settings-avatar" class="block text-xs font-medium text-slate-700">
              头像图片地址（avatar_url，可选）
            </label>
            <input
              id="settings-avatar"
              v-model="avatarUrl"
              type="url"
              placeholder="https://example.com/avatar.png（留空则自动显示默认头像）"
              class="ep-input"
              @input="avatarLoadError = false"
            />
          </div>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label for="settings-name" class="mb-1.5 block text-xs font-medium text-slate-700">
              用户昵称（display_name）
            </label>
            <input
              id="settings-name"
              v-model="displayName"
              type="text"
              placeholder="请输入你的昵称"
              class="ep-input"
            />
          </div>

          <div>
            <label for="settings-email" class="mb-1.5 block text-xs font-medium text-slate-700">
              登录邮箱（只读）
            </label>
            <input
              id="settings-email"
              :value="authStore.email"
              type="email"
              disabled
              class="ep-input !bg-slate-50 !text-slate-500 cursor-not-allowed"
            />
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
          <div class="text-xs text-slate-400">
            <span v-if="authStore.profile">
              创建于 {{ formatDate(authStore.profile.created_at) }} · 最近更新
              {{ formatShortDateTime(authStore.profile.updated_at) }}
            </span>
            <span v-else>资料记录将在首次保存或刷新时同步</span>
          </div>

          <button type="submit" class="ep-btn-primary" :disabled="saving">
            <Loader2 v-if="saving" class="h-4 w-4 animate-spin" />
            <Check v-else class="h-4 w-4" />
            <span>{{ saving ? '正在保存...' : '保存个人资料' }}</span>
          </button>
        </div>
      </form>
    </section>

    <!-- 账号安全与退出 -->
    <section class="ep-card p-6 sm:p-7">
      <div class="flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <ShieldCheck class="h-4 w-4 text-emerald-600" />
        <div>
          <h2 class="text-base font-semibold text-slate-900">数据隔离与会话管理</h2>
          <p class="text-xs text-slate-500">当前用户 ID：{{ authStore.user?.id }}</p>
        </div>
      </div>

      <div class="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div class="space-y-1">
          <p class="text-sm font-medium text-slate-900">行级安全策略（Supabase RLS）已生效</p>
          <p class="text-xs leading-relaxed text-slate-500">
            数据库通过 <code class="font-mono">auth.uid()</code> 严格隔离你的个人资料、课程、对话与测验记录，其他用户无法读取或修改。
          </p>
        </div>
        <button
          type="button"
          class="ep-btn-secondary shrink-0 !border-red-200 !text-red-600 hover:!bg-red-50"
          :disabled="signingOut"
          @click="handleSignOut"
        >
          <Loader2 v-if="signingOut" class="h-4 w-4 animate-spin" />
          <LogOut v-else class="h-4 w-4" />
          <span>{{ signingOut ? '正在退出...' : '退出登录' }}</span>
        </button>
      </div>
    </section>
  </div>
</template>

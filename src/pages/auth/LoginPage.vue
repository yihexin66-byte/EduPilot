<script setup lang="ts">
import { Eye, EyeOff, Loader2, Lock, Mail, Sparkles } from 'lucide-vue-next'
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SupabaseConfigAlert from '@/components/common/SupabaseConfigAlert.vue'
import { isSupabaseConfigured } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import { sanitizeSafeRedirect } from '@/utils/validators'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const toast = useToastStore()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const errorMessage = ref('')

/**
 * 提交邮箱与密码登录（真实接入 Supabase Auth）
 */
async function handleSubmit() {
  errorMessage.value = ''

  if (!isSupabaseConfigured) {
    errorMessage.value = '请先配置 .env.local 中的 Supabase 环境变量后再登录。'
    return
  }

  const trimmedEmail = email.value.trim()
  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errorMessage.value = '请输入有效的邮箱地址。'
    return
  }

  if (password.value.length < 6) {
    errorMessage.value = '密码长度至少为 6 位。'
    return
  }

  submitting.value = true
  try {
    await authStore.login(trimmedEmail, password.value)
    toast.success(`欢迎回来，${authStore.displayName}！`)

    // 若从受保护页面跳转而来，经过站内白名单校验后回到原目标页面
    const safeRedirect = sanitizeSafeRedirect(route.query.redirect)
    await router.replace(safeRedirect)
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : '登录失败，请稍后重试。'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="ep-card p-6 sm:p-8">
    <!-- 顶部标题 -->
    <div class="space-y-1.5">
      <div
        class="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-200/70"
      >
        <Sparkles class="h-3 w-3" />
        <span>欢迎回到 EduPilot</span>
      </div>
      <h1 class="pt-1 text-2xl font-semibold tracking-tight text-slate-900">登录你的学习空间</h1>
      <p class="text-sm text-slate-500">使用邮箱和密码登录，继续你的 AI 定制课程与测验。</p>
    </div>

    <!-- 未配置 Supabase 时的指引提示 -->
    <SupabaseConfigAlert class="mt-5" />

    <!-- 错误提示条 -->
    <div
      v-if="errorMessage"
      class="mt-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
    >
      {{ errorMessage }}
    </div>

    <!-- 登录表单 -->
    <form class="mt-6 space-y-4" @submit.prevent="handleSubmit">
      <div>
        <label for="login-email" class="mb-1.5 block text-xs font-medium text-slate-700">
          电子邮箱
        </label>
        <div class="relative">
          <Mail class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="login-email"
            v-model="email"
            type="email"
            autocomplete="email"
            placeholder="name@example.com"
            class="ep-input !pl-9"
          />
        </div>
      </div>

      <div>
        <label for="login-password" class="mb-1.5 block text-xs font-medium text-slate-700">
          密码
        </label>
        <div class="relative">
          <Lock class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="login-password"
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="current-password"
            placeholder="请输入你的密码"
            class="ep-input !pl-9 !pr-10"
          />
          <button
            type="button"
            class="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
            :aria-label="showPassword ? '隐藏密码' : '显示密码'"
            @click="showPassword = !showPassword"
          >
            <EyeOff v-if="showPassword" class="h-4 w-4" />
            <Eye v-else class="h-4 w-4" />
          </button>
        </div>
      </div>

      <button
        type="submit"
        class="ep-btn-primary mt-2 w-full !py-2.5 disabled:opacity-60"
        :disabled="submitting || !isSupabaseConfigured"
      >
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        <span>{{ submitting ? '正在验证身份...' : '登录' }}</span>
      </button>
    </form>

    <!-- 底部注册跳转 -->
    <div class="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
      还没有 EduPilot 账号？
      <RouterLink to="/register" class="font-medium text-indigo-600 hover:text-indigo-700">
        立即免费注册
      </RouterLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail, User, UserPlus } from 'lucide-vue-next'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import SupabaseConfigAlert from '@/components/common/SupabaseConfigAlert.vue'
import { isSupabaseConfigured } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'

const router = useRouter()
const authStore = useAuthStore()
const toast = useToastStore()

const displayName = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const errorMessage = ref('')
const awaitingEmailVerify = ref(false)

/**
 * 提交账号注册（真实接入 Supabase Auth + 数据库触发器自动创建 profiles 记录）
 */
async function handleRegister() {
  errorMessage.value = ''

  if (!isSupabaseConfigured) {
    errorMessage.value = '请先配置 .env.local 中的 Supabase 环境变量后再注册。'
    return
  }

  if (displayName.value.trim().length < 2) {
    errorMessage.value = '请填写至少 2 个字符的用户昵称。'
    return
  }

  const trimmedEmail = email.value.trim()
  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errorMessage.value = '请输入有效的电子邮箱地址。'
    return
  }

  if (password.value.length < 6) {
    errorMessage.value = '密码长度至少为 6 位。'
    return
  }

  if (password.value !== confirmPassword.value) {
    errorMessage.value = '两次输入的密码不一致，请检查后重试。'
    return
  }

  submitting.value = true
  try {
    const result = await authStore.register({
      email: trimmedEmail,
      password: password.value,
      displayName: displayName.value.trim(),
    })

    if (result.needsEmailConfirmation) {
      awaitingEmailVerify.value = true
      toast.info('注册成功，请查收验证邮件完成激活')
      return
    }

    toast.success(`注册成功，欢迎加入 EduPilot，${authStore.displayName}！`)
    await router.replace('/app/dashboard')
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : '注册失败，请稍后重试。'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="ep-card p-6 sm:p-8">
    <!-- 若 Supabase 开启了邮箱验证，展示清晰的收件提示卡片 -->
    <div v-if="awaitingEmailVerify" class="space-y-4 py-2 text-center">
      <div
        class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70"
      >
        <CheckCircle2 class="h-6 w-6" />
      </div>
      <h1 class="text-xl font-semibold text-slate-900">请查收验证邮件</h1>
      <p class="text-sm leading-relaxed text-slate-600">
        我们已向 <strong class="text-slate-900">{{ email }}</strong> 发送了一封确认邮件。点击邮件中的链接激活账号后，即可使用该邮箱登录 EduPilot。
      </p>
      <div class="pt-2">
        <RouterLink to="/login" class="ep-btn-primary w-full">前往登录页面</RouterLink>
      </div>
    </div>

    <template v-else>
      <div class="space-y-1.5">
        <div
          class="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-200/70"
        >
          <UserPlus class="h-3 w-3" />
          <span>开启你的 AI 学习之旅</span>
        </div>
        <h1 class="pt-1 text-2xl font-semibold tracking-tight text-slate-900">创建 EduPilot 账号</h1>
        <p class="text-sm text-slate-500">注册后将自动为你初始化个人学习档案与专属数据空间。</p>
      </div>

      <SupabaseConfigAlert class="mt-5" />

      <div
        v-if="errorMessage"
        class="mt-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
      >
        {{ errorMessage }}
      </div>

      <form class="mt-6 space-y-4" @submit.prevent="handleRegister">
        <div>
          <label for="reg-name" class="mb-1.5 block text-xs font-medium text-slate-700">
            用户昵称
          </label>
          <div class="relative">
            <User class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="reg-name"
              v-model="displayName"
              type="text"
              placeholder="例如：林小航"
              class="ep-input !pl-9"
            />
          </div>
        </div>

        <div>
          <label for="reg-email" class="mb-1.5 block text-xs font-medium text-slate-700">
            电子邮箱
          </label>
          <div class="relative">
            <Mail class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="reg-email"
              v-model="email"
              type="email"
              autocomplete="email"
              placeholder="name@example.com"
              class="ep-input !pl-9"
            />
          </div>
        </div>

        <div>
          <label for="reg-password" class="mb-1.5 block text-xs font-medium text-slate-700">
            设置密码
          </label>
          <div class="relative">
            <Lock class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="reg-password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="new-password"
              placeholder="至少 6 位字符"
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

        <div>
          <label for="reg-confirm" class="mb-1.5 block text-xs font-medium text-slate-700">
            确认密码
          </label>
          <div class="relative">
            <Lock class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="reg-confirm"
              v-model="confirmPassword"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="new-password"
              placeholder="再次输入密码"
              class="ep-input !pl-9"
            />
          </div>
        </div>

        <button
          type="submit"
          class="ep-btn-primary mt-2 w-full !py-2.5 disabled:opacity-60"
          :disabled="submitting || !isSupabaseConfigured"
        >
          <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
          <span>{{ submitting ? '正在创建账号...' : '创建账号' }}</span>
        </button>
      </form>

      <div class="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
        已有账号？
        <RouterLink to="/login" class="font-medium text-indigo-600 hover:text-indigo-700">
          直接登录
        </RouterLink>
      </div>
    </template>
  </div>
</template>

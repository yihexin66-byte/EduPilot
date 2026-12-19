<script setup lang="ts">
import { AlertTriangle } from 'lucide-vue-next'
import { isSupabaseConfigured } from '@/lib/supabase'

/**
 * 当本地尚未配置 .env.local 时显示的清晰指引卡片
 * 遵守原则：绝不编造虚假密钥，先提供清晰接口与配置教程
 */
</script>

<template>
  <div
    v-if="!isSupabaseConfigured"
    class="rounded-xl border border-amber-200 bg-amber-50/90 p-4 text-xs leading-relaxed text-amber-900"
  >
    <div class="flex items-start gap-2.5">
      <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
      <div class="space-y-1.5">
        <p class="font-semibold text-amber-950">尚未配置 Supabase 环境变量</p>
        <p>
          请在项目根目录复制 <code class="rounded bg-amber-100 px-1 py-0.5 font-mono">.env.example</code>
          为 <code class="rounded bg-amber-100 px-1 py-0.5 font-mono">.env.local</code>，填写
          <code class="rounded bg-amber-100 px-1 py-0.5 font-mono">VITE_SUPABASE_URL</code> 与
          <code class="rounded bg-amber-100 px-1 py-0.5 font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code>
          后重启开发服务器。
        </p>
        <p class="text-amber-800">
          详细步骤与数据库 SQL 初始化说明请查看项目文档
          <code class="rounded bg-amber-100 px-1 py-0.5 font-mono">docs/database-setup.md</code>。
        </p>
      </div>
    </div>
  </div>
</template>

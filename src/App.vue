<script setup lang="ts">
import ToastContainer from '@/components/common/ToastContainer.vue'

/**
 * 根组件保持极简，仅负责挂载顶层路由视图与全局轻提示容器。
 */
</script>

<template>
  <RouterView />
  <ToastContainer />
</template>

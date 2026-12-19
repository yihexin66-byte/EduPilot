import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * 全局 UI 状态管理
 * 遵循原则：Pinia 仅用于真正需要跨组件共享的界面状态（如移动端侧边栏开关）
 */
export const useUiStore = defineStore('ui', () => {
  /** 移动端抽屉式侧边栏是否展开 */
  const mobileSidebarOpen = ref(false)

  /** 顶部快捷搜索弹窗是否打开 */
  const searchModalOpen = ref(false)

  function openMobileSidebar() {
    mobileSidebarOpen.value = true
  }

  function closeMobileSidebar() {
    mobileSidebarOpen.value = false
  }

  function toggleMobileSidebar() {
    mobileSidebarOpen.value = !mobileSidebarOpen.value
  }

  function openSearchModal() {
    searchModalOpen.value = true
  }

  function closeSearchModal() {
    searchModalOpen.value = false
  }

  return {
    mobileSidebarOpen,
    searchModalOpen,
    openMobileSidebar,
    closeMobileSidebar,
    toggleMobileSidebar,
    openSearchModal,
    closeSearchModal,
  }
})

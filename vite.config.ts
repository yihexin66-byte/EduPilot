import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    // 启用 Tailwind CSS v4 Vite 插件
    tailwindcss(),
  ],
  resolve: {
    alias: {
      // 配置 @ 指向 src 目录，简化模块导入路径
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})

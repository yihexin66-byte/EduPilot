import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './style.css'

// 创建 Vue 应用实例，并依次挂载 Pinia 状态管理与 Vue Router 路由系统
const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')

# EduPilot 生产环境部署指南

本指南说明如何将 EduPilot 完整部署上线（后端托管于 Supabase，前端静态站点推荐托管于 Vercel 或 Cloudflare Pages，免费额度即可稳定运行个人作品集项目）。

---

## 第一步：确认 Supabase 后端已就绪

1. **数据库初始化**：已在 Supabase **SQL Editor** 运行最新版 [supabase/init_sql_editor.sql](../supabase/init_sql_editor.sql)，确认全部 10 张表已创建、RLS 全部开启，且已执行 `authenticated` 角色 `GRANT` 授权。
2. **配置 AI Secrets**：在 Supabase **Edge Functions → Secrets** 中配置并保存：
   - `AI_API_BASE_URL`
   - `AI_API_KEY`
   - `AI_MODEL`
3. **部署最终版 `ai-service`**：
   - 确认线上函数路径为 `/functions/v1/ai-service`；
   - 已粘贴部署最新版 [supabase/functions/ai-service/index.ts](../supabase/functions/ai-service/index.ts)（包含全部 4 个任务与超时加固）；
   - 在 `ai-service → Settings` 中确认网关 **Verify JWT with legacy secret** 为关闭状态（由函数内 `auth.getUser(jwt)` 执行严格 JWT 校验）。

---

## 第二步：推送代码到 GitHub

在项目根目录检查 `.gitignore` 确认 `.env.local` 不会被提交：

```powershell
git init
git add .
git status   # 确认输出中绝对不包含 .env.local！
git commit -m "feat: complete EduPilot AI learning SaaS platform"
git branch -M main
git remote add origin https://github.com/你的用户名/EduPilot.git
git push -u origin main
```

---

## 第三步：部署前端到 Vercel（推荐，约 2 分钟）

1. 登录 [https://vercel.com](https://vercel.com) → 点击 **Add New Project** → 导入你的 `EduPilot` GitHub 仓库。
2. 构建配置保持自动识别即可：
   - **Framework Preset**：`Vite`
   - **Build Command**：`npm run build`
   - **Output Directory**：`dist`
3. 在 **Environment Variables** 中添加以下 **2 个公开变量**（绝不填 `AI_API_KEY`）：
   - `VITE_SUPABASE_URL` = `https://你的项目ID.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = `你的Publishable密钥`
4. 点击 **Deploy** 等待约 1 分钟即可获得 HTTPS 线上访问地址！

### SPA 路由刷新配置（防直接刷新 `/app/courses` 报 404）

本项目已在根目录提供 [vercel.json](../vercel.json)，自动将所有前端路由回退到 `index.html`，确保在任意子路由按 `F5` 刷新都不会出现 404。

> 如果你选择部署到 **Cloudflare Pages**，无需额外文件（Cloudflare Pages 默认支持 SPA fallback），只需设置 Build command 为 `npm run build`、Output directory 为 `dist` 并填入同样的 2 个环境变量即可。

---

## 第四步：在 Supabase 配置线上重定向白名单（Authentication）

1. 打开 Supabase 控制台 → **Authentication → URL Configuration**。
2. 将 **Site URL** 填写为你的线上域名（如 `https://edupilot.vercel.app`）。
3. 在 **Redirect URLs** 中添加：
   - `https://你的线上域名/**`
   - `http://localhost:5173/**`（保留本地开发测试支持）

---

## 第五步：上线后安全与功能自检清单

- [ ] 打开浏览器开发者工具 **Sources / Network**，确认前端代码与网络请求中完全不包含 `AI_API_KEY` 或 `service_role`。
- [ ] 未登录直接访问线上 `/app/dashboard`，自动拦截跳转至 `/login`。
- [ ] 注册并登录新账号，刷新页面保持登录状态。
- [ ] 在 **AI Course Workshop** 生成一门 4~6 章课程并成功保存。
- [ ] 阅读章节并标记完成，确认进度条与 Dashboard 统计实时更新。
- [ ] 在 **AI Tutor** 连续对话两轮并刷新页面，历史对话完整恢复。
- [ ] 在章节页生成 5 道测验题，提交答题查看解析与错题本。
- [ ] 在 **Learning Analytics** 查看 ECharts 图表、AI 调用日志并生成一次 **AI 学习总结**。
- [ ] 切换手机视口检查抽屉侧边栏、双栏助教与图表响应式布局正常。

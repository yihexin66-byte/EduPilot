# EduPilot 数据库与认证配置指南（Phase 2）

本指南带你从零完成 Supabase 项目创建、PostgreSQL 10 张业务表初始化、RLS 数据隔离配置以及本地环境变量接入。

---

## 第一步：创建 Supabase 项目

1. 访问 [https://supabase.com](https://supabase.com) 注册并登录（推荐使用 GitHub 账号）。
2. 点击 **New Project**，填写项目名称（如 `edupilot`）、设置数据库密码并选择离你较近的区域（如 Singapore / Tokyo）。
3. 等待约 1~2 分钟，直到项目状态变为 **Active**。

---

## 第二步：初始化 10 张业务表与 RLS 安全策略

1. 在 Supabase 左侧导航栏点击 **SQL Editor** → 点击 **New query**。
2. 打开本项目中的 [supabase/init_sql_editor.sql](../supabase/init_sql_editor.sql)，**全选并复制**全部 SQL 内容，粘贴到 SQL Editor 中。
3. 点击右下角 **Run** 执行。
4. 执行完成后，底部结果表应返回全部 **10 张表**，且每一行的 `rowsecurity` 列均为 **`true`**（表示行级安全策略已开启）：
   - `ai_usage_logs`
   - `conversations`
   - `courses`
   - `lesson_progress`
   - `lessons`
   - `messages`
   - `profiles`
   - `quiz_attempts`
   - `quiz_questions`
   - `quizzes`

> 提示：该 SQL 脚本采用幂等写法，即使不小心重复点击执行也不会破坏已有数据表。

---

## 第三步：配置本地前端环境变量（`.env.local`）

1. 在 Supabase 左侧点击 **Project Settings（齿轮图标）** → **API Keys**（或 **Data API**）。
2. 复制以下两项公开配置：
   - **Project URL**（形如 `https://xxxxxxxxxxxx.supabase.co`）
   - **Publishable key**（或旧版界面中的 **anon public key**）
3. 在本项目根目录复制 `.env.example` 并重命名为 `.env.local`，填入真实值：

```env
VITE_SUPABASE_URL=https://你的项目ID.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=你的Publishable或Anon密钥
```

> ⚠️ **安全铁律**：
> - 严禁把 `service_role` / `secret` 密钥写入前端 `.env.local`！
> - 严禁把 `AI_API_KEY` 写入前端 `.env.local`！（Phase 3 会把它配置在 Supabase Edge Functions 的服务端 Secrets 中）
> - `.env.local` 已被 `.gitignore` 自动忽略，切勿手动强制提交到 GitHub。

4. 配置完成后，在终端**重启**开发服务器：

```powershell
npm run dev
```

---

## 第四步：（推荐）开发期关闭邮箱确认方便本地测试

Supabase 默认开启新注册邮箱验证（Confirm email）。本地开发测试时，如果不想每次测试注册都去收验证邮件：

1. 在 Supabase 左侧点击 **Authentication** → **Providers** → 点击展开 **Email**。
2. 暂时关闭 **Confirm email** 开关并点击 **Save**。
3. 关闭后，新注册的账号会立即自动登录并触发 `on_auth_user_created` 触发器，在 `public.profiles` 自动创建个人资料。

> 说明：即使不关闭该开关，本项目的注册页也已做好兼容，注册成功后会提示你前往邮箱点击验证链接再登录。

---

## 第五步：验收测试清单

1. **未登录拦截测试**：未登录时直接访问 `http://localhost:5173/app/dashboard`，会自动跳转至 `/login?redirect=/app/dashboard`。
2. **注册与自动建档测试**：访问 `/register` 注册账号 A，进入应用后打开 **Settings**，确认昵称自动显示；去 Supabase **Table Editor → profiles** 可看到已自动新增对应记录。
3. **刷新保持登录测试**：在任意 `/app/*` 页面按 `F5` 刷新，依然保持登录状态，且昵称与头像正常显示。
4. **资料修改测试**：在 **Settings** 修改昵称和头像链接并保存，刷新页面后修改依然生效，同时 `updated_at` 自动更新。
5. **RLS 用户隔离测试**：
   - 退出账号 A，注册并登录账号 B。
   - 账号 B 在 **Settings** 中只能看到并修改自己的资料；在浏览器控制台即使尝试查询 `profiles` 表，PostgreSQL RLS 也只会返回账号 B 自己的那一行，完全无法看到账号 A 的任何数据。

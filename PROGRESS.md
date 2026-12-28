# 项目进度记录

## 日期

2026-12-28

## 当前状态

- 本地开发环境可运行
- 聊天界面已完成
- 服务端流式接口已完成
- 前端流式渲染已完成
- 用户已手动验证前端流式输出成功

## 今日完成内容

### 1. 环境初始化

- 确认 Node.js 版本满足要求
- 使用 `npx nuxi@latest init` 初始化项目
- 当前项目为 Nuxt 4，已确认继续使用最新版本
- dev server 正常运行在 `http://localhost:3000`

### 2. 项目结构熟悉

- 新增 `app/pages/index.vue`
- 新增 `server/api/hello.get.ts`
- 验证前端可以通过 `$fetch` 调用服务端接口

### 3. 依赖与模型配置

- 安装 `openai` 依赖
- 新增 `.env.example`
- `.env` 已加入 `.gitignore`
- 已配置 `WEGENT_API_KEY`
- 服务端模型接口地址为 `https://ai.*/api/v1/wegent/v1/chat/completions`
- 使用模型 `weibo-deepseek-v4.1-flash`

### 4. 聊天界面

- 完成消息列表
- 完成输入框
- 完成发送按钮
- 完成加载状态
- 完成用户 / AI 气泡左右分开展示

### 5. 服务端流式接口

- 新增 `server/api/chat.post.ts`
- 接收前端提交的 `messages`
- 调用 Wegent 网关
- 开启 `stream: true`
- 将流式响应原样转发给前端

### 6. 前端流式渲染

- 使用原生 `fetch` 请求 `/api/chat`
- 使用 `ReadableStream` 逐块读取响应
- 解析 SSE 的 `data:` 行
- 处理 `[DONE]` 结束标记
- 将内容实时追加到 AI 气泡，形成打字机效果
- 支持错误提示和加载状态

## 今日遇到的问题

### 1. Nuxt 版本

- `nuxi@latest` 生成的是 Nuxt 4，而不是任务最初预期的 Nuxt 3
- 已确认继续使用最新版本

### 2. API Key 变量名

- 最初使用 `DEEPSEEK_API_KEY`
- 后来改为 `WEGENT_API_KEY`，以匹配 Wegent 网关
- 修改后已重启 dev server，认证通过

### 3. 模型接口认证

- 初次请求返回 `401 Unauthorized`
- 更换为有效的 `WEGENT_API_KEY` 后，接口返回 `HTTP 200`
- 响应类型为 `text/event-stream`

### 4. 浏览器自动化

- 内置浏览器自动点击“发送”时，操作授权超时
- 已改为人工手动测试
- 用户确认前端流式输出成功

## 明日计划

- 补充消息历史长度控制
- 增加停止生成按钮
- 优化错误提示文案
- 优化移动端样式
- 增加基础单元测试
- 补充 README 项目说明

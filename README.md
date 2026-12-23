# AI Coding Agent

一个基于 pnpm workspace 的轻量 AI Coding Agent 项目骨架，包含 React + TypeScript + Vite 聊天界面、Express 健康检查服务和共享 TypeScript 类型。

## 环境要求

- Node.js 20 或更高版本
- pnpm 10 或更高版本

## 安装与启动

```bash
pnpm install
pnpm dev
```

前端运行在 <http://localhost:5174>，后端运行在 <http://localhost:3001>。也可以分别使用 `pnpm dev:web` 和 `pnpm dev:server` 启动。

复制 `.env.example` 为 `apps/server/.env` 可配置后端端口。当前聊天界面仅为本地交互演示，不会调用后端或 AI 服务。

## 健康检查

```bash
curl http://localhost:3001/api/health
```

成功时返回：

```json
{"status":"ok","service":"ai-coding-agent-server"}
```

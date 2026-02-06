# Clawtopus 🐙

一键启动式 OpenClaw Agent 封装启动器，让普通用户也能轻松使用 AI Agent。

## ✨ 核心特性

### 🚀 真正的一键启动
- **内置 OpenClaw runtime**，无需预装 Node.js 或 OpenClaw
- 用户下载安装后即可直接使用
- Electron 内置 Node.js 环境，OpenClaw 作为依赖打包

### 🎯 首次启动引导
- 友好的设置向导，引导用户完成初始配置
- 支持 OpenAI、Anthropic、OpenRouter、DeepSeek 等主流服务
- 支持任意第三方聚合站（OneAPI、New API 等）

### 🤖 多 Agent 管理
- 创建和管理多个独立的 Agent 实例
- 每个 Agent 可配置不同的模型和人格
- 快速切换不同 Agent

### 👤 人格定制
- 可视化编辑 IDENTITY.md 和 SOUL.md
- 7 套预设人格模板（私人助理、代码专家、猫娘女友等）
- 支持导入/导出人格配置

### ⚙️ 灵活配置
- 支持 OpenAI、Anthropic、Google 等主流 API
- 支持第三方聚合站（OpenRouter、OneAPI 等）
- 自动检测可用模型 + 手动输入
- 模型连接测试

### 📱 多通道接入
- Telegram Bot
- WhatsApp Business
- Discord Bot
- Slack
- Web UI

### 🔧 技能管理
- 连接 ClawHub 技能市场
- 一键安装/卸载技能
- 中文名称和描述显示

## 快速开始

### 对于普通用户

1. 从 Release 页面下载对应系统的安装包
2. 安装并打开 Clawtopus
3. 按照首次启动引导完成 API 配置
4. 点击"启动"按钮
5. 配置 Telegram/WhatsApp 等通道
6. 开始与 Agent 对话！

### 对于开发者

#### 开发模式

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

#### 构建打包

```bash
# 构建所有平台
npm run package

# 仅构建 macOS
npm run package:mac

# 仅构建 Windows
npm run package:win

# 仅构建 Linux
npm run package:linux
```

打包后的安装文件在 `release/` 目录下。

## 项目结构

```
clawtopus/
├── src/
│   ├── main/           # Electron 主进程
│   │   └── index.ts    # 主进程入口（内置 OpenClaw 启动逻辑）
│   ├── preload/        # 预加载脚本
│   │   └── index.ts    # IPC 桥接
│   └── renderer/       # 渲染进程 (React)
│       ├── components/ # UI 组件
│       ├── pages/      # 页面组件
│       ├── stores/     # 状态管理
│       ├── styles/     # 全局样式
│       ├── App.tsx     # 主应用
│       └── main.tsx    # 入口文件
├── public/             # 静态资源
│   └── logo.png        # Clawtopus Logo
├── resources/          # 应用资源
│   └── personas/       # 人格模板
├── package.json        # 包含 OpenClaw 依赖和打包配置
├── vite.config.ts
├── tsconfig.json
└── tsconfig.main.json
```

## 技术栈

- **框架**: Electron + React + TypeScript
- **构建**: Vite + electron-builder
- **状态管理**: Zustand
- **UI**: 自定义深色科技风主题
- **编辑器**: CodeMirror 6
- **内置运行时**: OpenClaw (npm 依赖)

## 内置 OpenClaw 说明

本启动器将 OpenClaw 作为 npm 依赖打包，实现真正的"开箱即用"：

1. **无需预装环境**：Electron 内置 Node.js runtime
2. **自动管理依赖**：OpenClaw 及其所有依赖都打包在安装包内
3. **版本锁定**：确保稳定性，避免版本兼容问题
4. **离线可用**：安装后无需联网下载额外组件

### 打包配置

`package.json` 中的关键配置：

```json
{
  "build": {
    "asarUnpack": [
      "node_modules/openclaw/**/*"
    ]
  },
  "dependencies": {
    "openclaw": "^2026.2.3-1"
  }
}
```

- `asarUnpack`: 将 OpenClaw 解压到 `app.asar.unpacked` 目录，确保可以被 Node.js 正确加载

## 配置文件

启动器的配置存储在 `~/.openclaw/` 目录下：

- `openclaw.json` - 主配置文件
- `workspaces/` - Agent 工作空间
- `skills/` - 已安装技能

## 预设人格模板

| 模板 | 描述 | 推荐模型 |
|------|------|----------|
| 🤖 私人助理 | 专业高效，简洁不废话 | claude-sonnet-4 |
| 💻 代码专家 | 严谨细致，擅长解释 | claude-opus-4 |
| ✍️ 写作助手 | 文采斐然，善于润色 | gpt-4o |
| 🐱 猫娘女友 | 傲娇可爱，偶尔撒娇 | gemini-2.5-pro |
| 🎭 毒舌损友 | 嘴贱心善，吐槽大师 | claude-sonnet-4 |
| 🧙 赛博术士 | 神秘高深，说话带梗 | gpt-4o |
| 📚 知识学者 | 博学多才，引经据典 | claude-opus-4 |

## 许可证

MIT License

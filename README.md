# 🌐 LLM Translate - Chrome 翻译插件

基于大语言模型 API 的 Chrome 划词翻译插件，支持自定义 API、个人使用首选。

## 功能特性

- **🔥 划词翻译** — 选中文本后自动弹出翻译气泡
- **🌍 全页面翻译** — 右键菜单一键翻译整个页面
- **🔗 自定义 API** — 支持 OpenAI / DeepSeek / Gemini / Claude / LM Studio / 自定义
- **⚙️ 弹窗翻译** — 点击插件图标手动输入翻译
- **📋 复制结果** — 一键复制翻译结果
- **⌨️ 快捷键** — `Alt+T` 全页面翻译（需在 Chrome 设置）

## 支持的 API

| API | 说明 | 模型示例 |
|-----|------|---------|
| OpenAI | GPT-4o / GPT-4 / GPT-3.5 | gpt-4o-mini |
| DeepSeek | DeepSeek Chat | deepseek-chat |
| Gemini | Google Gemini 2.0 | gemini-2.0-flash |
| Claude | Anthropic Claude 3.5 | claude-3-5-haiku |
| LM Studio | 本地部署模型 | qwen3.5-9b |
| 自定义 | 任何 OpenAI 兼容 API | - |

## 安装方法

### 开发者模式安装（个人使用推荐）

1. 打开 Chrome，地址栏输入 `chrome://extensions/`
2. 开启右上角 **「开发者模式」**
3. 点击 **「加载已解压的扩展程序」**
4. 选择本项目文件夹 `chrome-translate-extension`
5. 点击插件图标 → ⚙️ 设置，填写你的 API Key

### 目录结构

```
chrome-translate-extension/
├── manifest.json          # 插件配置
├── background/
│   └── background.js     # Service Worker（API 调用、存储）
├── content/
│   └── content.js        # 内容脚本（划词、页面翻译）
├── popup/
│   ├── popup.html        # 插件弹窗
│   └── popup.js          # 弹窗逻辑
├── options/
│   ├── options.html      # 设置页面
│   └── options.js        # 设置逻辑
├── styles/
│   └── content.css       # 划词气泡样式
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

## 使用方法

### 划词翻译
1. 在任意网页选中文本
2. 等待 350ms（可配置）后自动弹出翻译气泡
3. hover 气泡可保持显示，点击 × 关闭

### 全页面翻译
1. 在页面内**右键** → **「LLM 翻译：翻译整个页面」**
2. 等待翻译进度条完成
3. 查看翻译结果，点击「恢复原文」返回

### 弹窗翻译
1. 点击 Chrome 工具栏的插件图标
2. 输入或粘贴文本，点击「🔄 翻译」
3. `Ctrl+Enter` 快捷翻译

### 设置 API
1. 点击插件图标 → **「设置」** 或右键 → **「LLM 翻译设置」**
2. 选择要使用的 API（OpenAI / DeepSeek / Gemini / Claude / LM Studio / 自定义）
3. 填写 **API Key**、**Endpoint**、**模型名称**
4. 点击 **「🧪 测试连接」** 验证
5. 点击 **「💾 保存设置」**

## 自定义 API 接入

如果你的 API 是 OpenAI 兼容格式（ChatML），选择「🌟 自定义 API」，填写：

- **API Key**: 你的密钥
- **Endpoint**: `https://your-api.com/v1/chat/completions`
- **模型**: 如 `qwen2.5-7b-instruct`

## 注意事项

- API Key 仅存储在本地 Chrome Storage，不会传输到任何第三方
- 全页面翻译会分块处理长文本，每块最多 3000 字符
- 建议使用支持函数调用的模型（GPT-4、Claude 3 等）以获得最佳翻译质量
- 如果划词翻译没反应，检查是否禁用了插件或网页限制了脚本注入

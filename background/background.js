// ============================================================
// background.js - Service Worker (MV3)
// ============================================================

const DEFAULT_CONFIG = {
  // 当前选中的 API
  activeApi: 'openai',
  
  // API 配置
  apis: {
    openai: {
      name: 'OpenAI (GPT 系列)',
      endpoint: 'https://api.openai.com/v1/chat/completions',
      apiKey: '',
      model: 'gpt-4o-mini',
      temperature: 0.3,
      maxTokens: 1000,
    },
    deepseek: {
      name: 'DeepSeek',
      endpoint: 'https://api.deepseek.com/v1/chat/completions',
      apiKey: '',
      model: 'deepseek-chat',
      temperature: 0.3,
      maxTokens: 1000,
    },
    gemini: {
      name: 'Google Gemini',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/models',
      apiKey: '',
      model: 'gemini-2.0-flash',
      temperature: 0.3,
      maxTokens: 1000,
    },
    anthropic: {
      name: 'Anthropic (Claude)',
      endpoint: 'https://api.anthropic.com/v1/messages',
      apiKey: '',
      model: 'claude-3-5-haiku-20241022',
      temperature: 0.3,
      maxTokens: 1000,
    },
    lmstudio: {
      name: 'LM Studio (本地)',
      endpoint: 'http://localhost:1234/v1/chat/completions',
      apiKey: '',
      model: '',
      temperature: 0.3,
      maxTokens: 1000,
    },
    custom: {
      name: '自定义 API',
      endpoint: '',
      apiKey: '',
      model: '',
      temperature: 0.3,
      maxTokens: 1000,
    }
  },

  // 翻译行为
  sourceLang: 'auto',
  targetLang: 'zh-CN',
  autoTranslate: false,
  selectionDelay: 300,
  maxContextChars: 2000,

  // 快捷键
  hotkeyFullPage: 'Alt+T',
  hotkeySelection: 'Alt+S',

  // 显示设置
  showPopup: true,
  popupWidth: 420,
  popupMaxHeight: 520,
  autoLangDetect: true,
};

// ============================================================
// 存储管理
// ============================================================

/**
 * 从 storage 加载配置（带默认值）
 */
async function loadConfig() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['config'], (result) => {
      const saved = result.config || {};
      // 深度合并：保留所有新增字段的默认值
      const merged = deepMerge(DEFAULT_CONFIG, saved);
      resolve(merged);
    });
  });
}

/**
 * 保存配置到 storage
 */
async function saveConfig(config) {
  return new Promise((resolve) => {
    chrome.storage.local.set({ config }, resolve);
  });
}

/**
 * 深度合并对象
 */
function deepMerge(target, source) {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    if (
      source[key] &&
      typeof source[key] === 'object' &&
      !Array.isArray(source[key])
    ) {
      result[key] = deepMerge(target[key] || {}, source[key]);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}

// ============================================================
// API 调用
// ============================================================

/**
 * 通用 LLM 翻译调用
 */
async function translateText(text, config) {
  const api = config.apis[config.activeApi];
  if (!api || !api.endpoint || !api.apiKey) {
    throw new Error(`API [${config.activeApi}] 未配置完整，请先在设置中填写。`);
  }

  const systemPrompt = buildSystemPrompt(config.targetLang, config.sourceLang);

  // OpenAI / 兼容格式 (DeepSeek, LM Studio 等)
  if (config.activeApi === 'openai' || 
      config.activeApi === 'deepseek' || 
      config.activeApi === 'lmstudio' ||
      config.activeApi === 'custom') {
    return callOpenAICompatible(text, api, systemPrompt);
  }

  // Gemini
  if (config.activeApi === 'gemini') {
    return callGemini(text, api, systemPrompt);
  }

  // Anthropic
  if (config.activeApi === 'anthropic') {
    return callAnthropic(text, api, systemPrompt);
  }

  throw new Error(`不支持的 API 类型: ${config.activeApi}`);
}

function buildSystemPrompt(targetLang, sourceLang) {
  const langMap = {
    'zh-CN': '简体中文',
    'zh-TW': '繁体中文',
    'en': '英语',
    'ja': '日语',
    'ko': '韩语',
    'fr': '法语',
    'de': '德语',
    'es': '西班牙语',
    'ru': '俄语',
    'ar': '阿拉伯语',
    'auto': '自动检测',
  };

  const src = sourceLang === 'auto' ? '自动检测' : (langMap[sourceLang] || sourceLang);
  const tgt = langMap[targetLang] || targetLang;

  return `你是一位专业翻译专家。请将下面的文本翻译成${tgt}。

要求：
- 只返回翻译结果，不要解释，不要备注
- 如果已是${tgt}语言，直接返回原文
- 保持原文的语气、风格和专业术语
- 代码块、链接、邮箱等保持原样

## 翻译方向：${src} → ${tgt}`;
}

async function callOpenAICompatible(text, api, systemPrompt) {
  const response = await fetch(api.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${api.apiKey}`,
    },
    body: JSON.stringify({
      model: api.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: text },
      ],
      temperature: api.temperature ?? 0.3,
      max_tokens: api.maxTokens ?? 1000,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`API 错误 ${response.status}: ${err}`);
  }

  const data = await response.json();
  return data.choices[0].message.content.trim();
}

async function callGemini(text, api, systemPrompt) {
  const url = `${api.endpoint}/${api.model}:generateContent?key=${api.apiKey}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${systemPrompt}\n\n${text}` }] }],
      generationConfig: {
        temperature: api.temperature ?? 0.3,
        maxOutputTokens: api.maxTokens ?? 1000,
      },
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Gemini API 错误 ${response.status}: ${err}`);
  }

  const data = await response.json();
  return data.candidates[0].content.parts[0].text.trim();
}

async function callAnthropic(text, api, systemPrompt) {
  const response = await fetch(api.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': api.apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: api.model,
      system: systemPrompt,
      messages: [{ role: 'user', content: text }],
      temperature: api.temperature ?? 0.3,
      max_tokens: api.maxTokens ?? 1000,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Anthropic API 错误 ${response.status}: ${err}`);
  }

  const data = await response.json();
  return data.content[0].text.trim();
}

// ============================================================
// 右键菜单
// ============================================================

function setupContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'translate-selection',
      title: '🌐 LLM 翻译：选中文本',
      contexts: ['selection'],
    });

    chrome.contextMenus.create({
      id: 'translate-page',
      title: '🌐 LLM 翻译：翻译整个页面',
      contexts: ['page'],
    });

    chrome.contextMenus.create({
      id: 'open-settings',
      title: '⚙️ LLM 翻译设置',
      contexts: ['page'],
    });
  });
}

// ============================================================
// 消息处理
// ============================================================

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    if (msg.type === 'translate') {
      try {
        const config = await loadConfig();
        if (msg.sourceLang) config.sourceLang = msg.sourceLang;
        if (msg.targetLang) config.targetLang = msg.targetLang;
        const result = await translateText(msg.text, config);
        sendResponse({ success: true, result });
      } catch (e) {
        sendResponse({ success: false, error: e.message });
      }
    } else if (msg.type === 'get-config') {
      const config = await loadConfig();
      sendResponse({ success: true, config });
    } else if (msg.type === 'save-config') {
      await saveConfig(msg.config);
      sendResponse({ success: true });
    } else if (msg.type === 'get-default-config') {
      sendResponse({ success: true, config: DEFAULT_CONFIG });
    }
  })();
  return true; // 保持消息通道开放供异步响应
});

// ============================================================
// 右键菜单点击
// ============================================================

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId === 'translate-selection') {
    const text = info.selectionText;
    if (!text) return;

    try {
      const config = await loadConfig();
      const result = await translateText(text, config);

      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, {
          type: 'show-translate-popup',
          original: text,
          translated: result,
          x: info.x !== undefined ? info.x : undefined,
          y: info.y !== undefined ? info.y : undefined,
        });
      }
    } catch (e) {
      alert(`翻译失败：${e.message}`);
    }
  }

  if (info.menuItemId === 'translate-page') {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, { type: 'translate-full-page' });
    }
  }

  if (info.menuItemId === 'open-settings') {
    chrome.runtime.openOptionsPage();
  }
});

// ============================================================
// 安装 / 更新
// ============================================================

chrome.runtime.onInstalled.addListener(() => {
  setupContextMenu();
  console.log('🌐 LLM Translate 插件已安装');
});

chrome.runtime.onStartup.addListener(() => {
  setupContextMenu();
});

// ============================================================
// 启动
// ============================================================

setupContextMenu();
console.log('🌐 LLM Translate Service Worker 已启动');

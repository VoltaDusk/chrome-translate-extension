// ============================================================
// popup.js - 弹窗逻辑
// ============================================================

document.addEventListener('DOMContentLoaded', async () => {
  const inputText = document.getElementById('input-text');
  const sourceLang = document.getElementById('source-lang');
  const targetLang = document.getElementById('target-lang');
  const outputBox = document.getElementById('output-box');
  const errorMsg = document.getElementById('error-msg');
  const apiStatus = document.getElementById('api-status');

  // 从当前标签页获取划词内容
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab.id) {
      chrome.tabs.sendMessage(tab.id, { type: 'get-selection' }, (res) => {
        if (res && res.text && res.text.trim()) {
          inputText.value = res.text.trim();
        }
      });
    }
  } catch (e) { /* ignore */ }

  // 加载配置
  let config = null;
  try {
    const res = await chrome.runtime.sendMessage({ type: 'get-config' });
    if (res.success) {
      config = res.config;
      // 回填语言设置
      if (config.sourceLang) sourceLang.value = config.sourceLang;
      if (config.targetLang) targetLang.value = config.targetLang;

      // 更新状态
      const api = config.apis[config.activeApi];
      if (api && api.apiKey) {
        apiStatus.textContent = '● ' + (api.name || config.activeApi);
        apiStatus.style.color = '#51cf66';
      } else {
        apiStatus.textContent = '⚠️ 未配置 API';
        apiStatus.style.color = '#ffa502';
      }
    }
  } catch (e) {
    apiStatus.textContent = '● 就绪';
  }

  // 翻译
  async function doTranslate() {
    const text = inputText.value.trim();
    if (!text) return;

    outputBox.textContent = '正在翻译…';
    outputBox.className = 'output-box loading';
    errorMsg.style.display = 'none';

    try {
      const res = await chrome.runtime.sendMessage({
        type: 'translate',
        text: text,
        sourceLang: sourceLang.value,
        targetLang: targetLang.value,
      });

      if (res.success) {
        outputBox.textContent = res.result;
        outputBox.className = 'output-box success';
      } else {
        outputBox.textContent = '';
        outputBox.className = 'output-box error';
        errorMsg.textContent = res.error;
        errorMsg.style.display = 'block';
      }
    } catch (e) {
      outputBox.textContent = '';
      outputBox.className = 'output-box error';
      errorMsg.textContent = e.message;
      errorMsg.style.display = 'block';
    }
  }

  // 交换语言
  function swapLang() {
    if (sourceLang.value === 'auto') return;
    const tmp = sourceLang.value;
    sourceLang.value = targetLang.value;
    targetLang.value = tmp;
  }

  // 复制
  function copyOutput() {
    const text = outputBox.textContent;
    if (!text || outputBox.classList.contains('loading')) return;
    navigator.clipboard.writeText(text).then(() => {
      const btn = document.getElementById('copy-btn');
      const orig = btn.textContent;
      btn.textContent = '✓ 已复制';
      setTimeout(() => { btn.textContent = orig; }, 1500);
    });
  }

  // 清空
  function clearAll() {
    inputText.value = '';
    outputBox.textContent = '等待输入…';
    outputBox.className = 'output-box';
    errorMsg.style.display = 'none';
    inputText.focus();
  }

  // 事件绑定
  document.getElementById('translate-btn').addEventListener('click', doTranslate);
  document.getElementById('swap-btn').addEventListener('click', swapLang);
  document.getElementById('copy-btn').addEventListener('click', copyOutput);
  document.getElementById('clear-btn').addEventListener('click', clearAll);
  document.getElementById('open-options').addEventListener('click', (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });
  document.getElementById('settings-btn').addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  // 回车翻译（Ctrl+Enter 换行）
  inputText.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault();
      doTranslate();
    }
  });
});

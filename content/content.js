// ============================================================
// content.js - 划词翻译 + 网页翻译
// ============================================================

(function () {
  'use strict';

  // 唯一标识，防止重复注入
  if (window.__LLMTranslate__) return;
  window.__LLMTranslate__ = true;

  // ============================================================
  // 浮动图标（点击翻译）
  // ============================================================

  let floatIcon = null;
  let floatIconRect = null;

  function createFloatIcon() {
    if (floatIcon) return floatIcon;
    floatIcon = document.createElement('div');
    floatIcon.id = 'lt-float-icon';
    floatIcon.innerHTML = '🌐';
    floatIcon.title = '点击翻译';
    floatIcon.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!floatIconRect) return;
      const rect = { left: floatIconRect.left, top: floatIconRect.top };
      const text = window.getSelection().toString().trim();
      if (text) {
        doSelectionTranslate(text, rect);
      }
      hideFloatIcon();
    });
    document.body.appendChild(floatIcon);
    return floatIcon;
  }

  function showFloatIcon(rect) {
    const icon = createFloatIcon();
    floatIconRect = rect;
    const iconX = rect.right !== undefined ? rect.right : rect.left + 50;
    const iconY = rect.top + window.scrollY - 14;
    icon.style.left = (iconX + window.scrollX + 4) + 'px';
    icon.style.top = iconY + 'px';
    icon.classList.add('lt-visible');
  }

  function hideFloatIcon() {
    if (!floatIcon) return;
    floatIcon.classList.remove('lt-visible');
    floatIconRect = null;
  }

  // ============================================================
  // 翻译气泡 UI
  // ============================================================

  let popupEl = null;
  let hideTimer = null;

  function createPopup() {
    if (popupEl) return popupEl;

    popupEl = document.createElement('div');
    popupEl.id = 'llm-translate-popup';
    popupEl.innerHTML = `
      <div class="lt-header">
        <span class="lt-title">🌐 翻译结果</span>
        <button class="lt-close" title="关闭">×</button>
      </div>
      <div class="lt-body">
        <div class="lt-original"></div>
        <div class="lt-divider">⇓</div>
        <div class="lt-translated"></div>
      </div>
      <div class="lt-footer">
        <span class="lt-status"></span>
        <button class="lt-copy-btn" title="复制翻译结果">📋 复制</button>
      </div>
    `;

    popupEl.querySelector('.lt-close').addEventListener('click', hidePopup);

    popupEl.querySelector('.lt-copy-btn').addEventListener('click', () => {
      const text = popupEl.querySelector('.lt-translated').textContent;
      navigator.clipboard.writeText(text).then(() => {
        showToast('已复制到剪贴板 ✓');
      });
    });

    popupEl.addEventListener('mouseenter', () => {
      clearTimeout(hideTimer);
    });
    popupEl.addEventListener('mouseleave', () => {
      hideTimer = setTimeout(hidePopup, 600);
    });

    document.body.appendChild(popupEl);
    return popupEl;
  }

  function positionPopup(el, x, y) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = x + 12;
    let top = y + 12;
    if (left + 400 > vw) left = x - 412;
    if (top + 300 > vh) top = y - 310;
    el.style.left = (left + window.scrollX) + 'px';
    el.style.top = (top + window.scrollY) + 'px';
  }

  function showPopup(x, y, original, translated) {
    const el = createPopup();
    el.querySelector('.lt-original').textContent = truncate(original, 300);
    el.querySelector('.lt-translated').textContent = translated;
    el.querySelector('.lt-status').textContent = '';
    el.classList.remove('lt-loading', 'lt-error');
    el.classList.add('lt-visible');
    positionPopup(el, x, y);
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hidePopup, 4000);
  }

  function showLoading(x, y, text) {
    const el = createPopup();
    el.querySelector('.lt-original').textContent = truncate(text, 300);
    el.querySelector('.lt-translated').textContent = '正在翻译...';
    el.querySelector('.lt-status').textContent = '';
    el.classList.add('lt-loading', 'lt-visible');
    el.classList.remove('lt-error');
    positionPopup(el, x, y);
    clearTimeout(hideTimer);
  }

  function showError(x, y, text, error) {
    const el = createPopup();
    el.querySelector('.lt-original').textContent = truncate(text, 300);
    el.querySelector('.lt-translated').textContent = '❌ ' + error;
    el.classList.add('lt-error');
    el.classList.remove('lt-loading', 'lt-visible');
    positionPopup(el, x, y);
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hidePopup, 6000);
  }

  function hidePopup() {
    if (!popupEl) return;
    popupEl.classList.remove('lt-visible');
    clearTimeout(hideTimer);
  }

  function showToast(msg) {
    const toast = document.createElement('div');
    toast.className = 'lt-toast';
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2000);
  }

  function truncate(text, max) {
    if (text.length <= max) return text;
    return text.slice(0, max) + '...';
  }

  // ============================================================
  // 划词翻译
  // ============================================================

  let selectionTimer = null;

  async function doSelectionTranslate(text, rect) {
    showLoading(rect.left, rect.top, text);

    try {
      const configRes = await chrome.runtime.sendMessage({ type: 'get-config' });
      const config = configRes.config || {};

      const res = await chrome.runtime.sendMessage({
        type: 'translate',
        text: text,
        sourceLang: config.sourceLang || 'auto',
        targetLang: config.targetLang || 'zh-CN',
      });
      if (res.success) {
        showPopup(rect.left, rect.top, text, res.result);
      } else {
        showError(rect.left, rect.top, text, res.error);
      }
    } catch (e) {
      showError(rect.left, rect.top, text, e.message);
    }
  }

  document.addEventListener('mouseup', (e) => {
    if (popupEl && popupEl.contains(e.target)) return;
    if (floatIcon && floatIcon.contains(e.target)) return;
    if (floatIcon && floatIcon.classList.contains('lt-visible')) {
      hideFloatIcon();
    }

    const sel = window.getSelection().toString().trim();
    if (!sel || sel.length < 1) return;

    clearTimeout(selectionTimer);
    selectionTimer = setTimeout(() => {
      const sel2 = window.getSelection().toString().trim();
      if (!sel2) return;

      const range = window.getSelection().rangeCount > 0 ? window.getSelection().getRangeAt(0) : null;
      const rect = range ? range.getBoundingClientRect() : { left: e.clientX, top: e.clientY };
      showFloatIcon(rect);
    }, 200);
  });

  document.addEventListener('mousedown', (e) => {
    if (floatIcon && floatIcon.classList.contains('lt-visible') && !floatIcon.contains(e.target)) {
      hideFloatIcon();
    }
  });

  window.addEventListener('scroll', () => {
    hideFloatIcon();
  }, true);

  // ============================================================
  // 全页面翻译（批量翻译，更快）
  // ============================================================

  let _pageConfig = null;
  let _pageTranslating = false;

  async function getPageConfig() {
    if (!_pageConfig) {
      const res = await chrome.runtime.sendMessage({ type: 'get-config' });
      _pageConfig = res.config || {};
    }
    return _pageConfig;
  }

  async function translateFullPage() {
    if (_pageTranslating) return;
    _pageTranslating = true;

    const config = await getPageConfig();
    const blocks = collectTextBlocks(document.body);

    if (blocks.length === 0) {
      alert('页面无可翻译文本。');
      _pageTranslating = false;
      return;
    }

    if (blocks.length > 15) {
      const confirmed = confirm('页面内容较长（约 ' + blocks.length + ' 个段落），翻译可能耗时较长。是否继续？');
      if (!confirmed) { _pageTranslating = false; return; }
    }

    const overlay = createOverlay();

    try {
      const concurrency = 3;
      const translatedBlocks = [];

      for (let i = 0; i < blocks.length; i += concurrency) {
        const chunk = blocks.slice(i, i + concurrency);
        overlay.update(Math.min(i + concurrency, blocks.length), blocks.length, '翻译中...');

        const promises = chunk.map(block =>
          chrome.runtime.sendMessage({
            type: 'translate',
            text: block.text,
            sourceLang: config.sourceLang || 'auto',
            targetLang: config.targetLang || 'zh-CN',
          }).then(res => ({
            element: block.element,
            translated: res.success ? res.result : block.text
          }))
        );

        const results = await Promise.all(promises);
        translatedBlocks.push(...results);

        await sleep(80);
      }

      overlay.update(blocks.length, blocks.length, '正在应用翻译...');
      await sleep(100);

      applyTranslatedBlocks(translatedBlocks);
      overlay.remove();
      addPageRestoreButton();
      showToast('🌐 双语翻译完成！');

    } catch (e) {
      overlay.remove();
      alert('翻译出错：' + e.message);
    }

    _pageTranslating = false;
  }

  function collectTextBlocks(root) {
    const blocks = [];
    const selector = 'div, p, li, td, th, span, a, h1, h2, h3, h4, h5, h6, article, section, blockquote, label';
    const elements = root.querySelectorAll(selector);

    for (const el of elements) {
      if (!el || !el.nodeType) continue;
      if (el.closest('.lt-translation-badge, .lt-translate-overlay, #lt-overlay, script, style, noscript, svg, canvas')) continue;
      if (el.closest('script, style, noscript, svg, canvas, textarea, input, select')) continue;

      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      if (el.childNodes.length !== 1 || el.childNodes[0].nodeType !== Node.TEXT_NODE) continue;

      const text = el.textContent.trim();
      if (text.length >= 10 && text.length <= 500) {
        blocks.push({ element: el, text });
      }
    }

    return blocks;
  }

  function applyTranslatedBlocks(translatedBlocks) {
    for (const { element, translated } of translatedBlocks) {
      if (!element || !element.isConnected) continue;

      const badge = document.createElement('span');
      badge.className = 'lt-translation-badge';
      badge.textContent = translated;
      element.appendChild(badge);
    }
  }

  function addPageRestoreButton() {
    const btn = document.createElement('button');
    btn.className = 'lt-restore-btn';
    btn.textContent = '🌐 恢复原文';
    btn.addEventListener('click', () => {
      document.querySelectorAll('.lt-translation-badge').forEach(b => b.remove());
      document.querySelectorAll('.lt-restore-btn').forEach(b => b.remove());
      showToast('已恢复原文');
    });
    document.body.appendChild(btn);
  }

  function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
  }

  function createOverlay() {
    const el = document.createElement('div');
    el.id = 'lt-overlay';
    el.innerHTML = '<div class="lt-overlay-box"><div class="lt-overlay-title">🌐 正在翻译全页面</div><div class="lt-overlay-progress"><div class="lt-overlay-bar"></div></div><div class="lt-overlay-status">准备中...</div></div>';
    document.body.appendChild(el);

    return {
      update: (current, total, status) => {
        const pct = Math.round((current / total) * 100);
        el.querySelector('.lt-overlay-bar').style.width = pct + '%';
        el.querySelector('.lt-overlay-status').textContent = status;
      },
      remove: () => el.remove(),
    };
  }

  // ============================================================
  // 消息监听
  // ============================================================

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type === 'show-translate-popup') {
      showPopup(msg.x || window.innerWidth / 2, msg.y || window.innerHeight / 2, msg.original, msg.translated);
    }
    if (msg.type === 'translate-full-page') {
      translateFullPage();
    }
    if (msg.type === 'get-selection') {
      const sel = window.getSelection().toString().trim();
      sendResponse({ text: sel });
    }
    return true;
  });

  console.log('🌐 LLM Translate 内容脚本已加载');
})();

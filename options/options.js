// ============================================================
// options.js - 设置页逻辑
// ============================================================

const API_DEFS = {
  openai: {
    name: 'OpenAI (GPT 系列)',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
    endpointHint: 'https://api.openai.com/v1/chat/completions',
    supportsTemp: true,
  },
  deepseek: {
    name: 'DeepSeek',
    endpoint: 'https://api.deepseek.com/v1/chat/completions',
    model: 'deepseek-chat',
    endpointHint: 'https://api.deepseek.com/v1/chat/completions',
    supportsTemp: true,
  },
  gemini: {
    name: 'Google Gemini',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models',
    model: 'gemini-2.0-flash',
    endpointHint: 'https://generativelanguage.googleapis.com/v1beta/models',
    supportsTemp: true,
  },
  anthropic: {
    name: 'Anthropic (Claude)',
    endpoint: 'https://api.anthropic.com/v1/messages',
    model: 'claude-3-5-haiku-20241022',
    endpointHint: 'https://api.anthropic.com/v1/messages',
    supportsTemp: true,
  },
  lmstudio: {
    name: 'LM Studio (本地模型)',
    endpoint: 'http://localhost:1234/v1/chat/completions',
    model: 'qwen3.5-9b',
    endpointHint: 'http://localhost:1234/v1/chat/completions',
    supportsTemp: true,
  },
  custom: {
    name: '🌟 自定义 API',
    endpoint: '',
    model: '',
    endpointHint: '输入你的 API 地址',
    supportsTemp: true,
  },
};

document.addEventListener('DOMContentLoaded', init);

async function init() {
  const res = await chrome.runtime.sendMessage({ type: 'get-config' });
  const config = res.success ? res.config : res.config || {};

  renderApiList(config);
  applyConfigToForm(config);

  document.getElementById('save-btn').addEventListener('click', saveConfig);
  document.getElementById('reset-btn').addEventListener('click', resetConfig);
}

function renderApiList(config) {
  const container = document.getElementById('api-list');
  container.innerHTML = '';

  for (const [id, def] of Object.entries(API_DEFS)) {
    const saved = config.apis?.[id] || {};
    const isActive = config.activeApi === id;
    const hasKey = !!(saved.apiKey);
    const endpoint = saved.endpoint || def.endpoint;
    const model = saved.model || def.model;
    const temperature = saved.temperature ?? 0.3;
    const maxTokens = saved.maxTokens ?? 1000;

    const card = document.createElement('div');
    card.className = 'api-card' + (isActive ? ' active' : '');
    card.dataset.apiId = id;

    card.innerHTML = `
      <div class="api-card-header">
        <div class="api-card-left">
          <input type="radio" class="api-radio" name="api" value="${id}" ${isActive ? 'checked' : ''}>
          <span class="api-name">${def.name}</span>
          ${hasKey ? '<span class="api-status">✓ 已配置</span>' : '<span class="api-status missing">⚠ 未配置</span>'}
        </div>
        <span class="api-toggle ${isActive ? 'open' : ''}">▼</span>
      </div>
      <div class="api-config ${isActive ? 'open' : ''}" data-api="${id}">
        <div class="form-grid">
          <div class="form-group full">
            <label class="form-label">API Key</label>
            <input type="password" class="form-input api-field" data-field="apiKey" data-api="${id}"
              value="${saved.apiKey || ''}" placeholder="sk-...">
          </div>
          <div class="form-group full">
            <label class="form-label">Endpoint <span style="color:#555;font-weight:normal">(${def.endpointHint})</span></label>
            <input type="text" class="form-input api-field" data-field="endpoint" data-api="${id}"
              value="${endpoint}" placeholder="${def.endpointHint}">
          </div>
          <div class="form-group">
            <label class="form-label">模型</label>
            <input type="text" class="form-input api-field" data-field="model" data-api="${id}"
              value="${model}" placeholder="${def.model}">
          </div>
          <div class="form-group">
            <label class="form-label">Temperature</label>
            <input type="number" class="form-input api-field" data-field="temperature" data-api="${id}"
              value="${temperature}" min="0" max="2" step="0.1">
          </div>
          <div class="form-group">
            <label class="form-label">Max Tokens</label>
            <input type="number" class="form-input api-field" data-field="maxTokens" data-api="${id}"
              value="${maxTokens}" min="100" max="8000" step="100">
          </div>
        </div>
        <div class="test-row">
          <button class="btn btn-secondary test-btn" data-api="${id}" style="font-size:12px;padding:6px 14px;">🧪 测试连接</button>
          <span class="test-result" id="test-result-${id}"></span>
        </div>
      </div>
    `;

    card.querySelector('.api-card-header').addEventListener('click', () => {
      const wasOpen = card.querySelector('.api-config').classList.contains('open');
      container.querySelectorAll('.api-config').forEach(el => el.classList.remove('open'));
      container.querySelectorAll('.api-toggle').forEach(el => el.classList.remove('open'));
      container.querySelectorAll('.api-card').forEach(el => el.classList.remove('active'));
      if (!wasOpen) {
        card.querySelector('.api-config').classList.add('open');
        card.querySelector('.api-toggle').classList.add('open');
        card.classList.add('active');
      }
    });

    card.querySelector('.api-radio').addEventListener('change', (e) => {
      if (e.target.checked) {
        container.querySelectorAll('.api-radio').forEach(r => {
          r.closest('.api-card').classList.remove('active');
          r.closest('.api-card').querySelector('.api-config').classList.remove('open');
          r.closest('.api-card').querySelector('.api-toggle').classList.remove('open');
        });
        card.classList.add('active');
        card.querySelector('.api-config').classList.add('open');
        card.querySelector('.api-toggle').classList.add('open');
        card.querySelector('.api-radio').checked = true;
      }
    });

    card.querySelector('.test-btn').addEventListener('click', async (e) => {
      const resultEl = document.getElementById('test-result-' + id);
      resultEl.textContent = '测试中…';
      resultEl.className = 'test-result';

      try {
        const apiData = collectApiData(id);
        if (!apiData.apiKey) {
          resultEl.textContent = '请先填写 API Key';
          resultEl.className = 'test-result fail';
          return;
        }

        const resp = await chrome.runtime.sendMessage({
          type: 'translate',
          text: 'Hello',
        });

        if (resp.success) {
          resultEl.textContent = '✓ 连接成功！';
          resultEl.className = 'test-result ok';
        } else {
          resultEl.textContent = '✗ ' + resp.error;
          resultEl.className = 'test-result fail';
        }
      } catch (e) {
        resultEl.textContent = '✗ ' + e.message;
        resultEl.className = 'test-result fail';
      }
    });

    container.appendChild(card);
  }
}

function collectApiData(apiId) {
  const fields = {};
  document.querySelectorAll('.api-field[data-api="' + apiId + '"]').forEach(input => {
    const field = input.dataset.field;
    let val = input.value;
    if (field === 'temperature' || field === 'maxTokens') {
      val = parseFloat(val) || 0;
    }
    fields[field] = val;
  });
  return fields;
}

function applyConfigToForm(config) {
  if (config.sourceLang) document.getElementById('source-lang').value = config.sourceLang;
  if (config.targetLang) document.getElementById('target-lang').value = config.targetLang;
  if (config.temperature !== undefined) document.getElementById('temperature').value = config.temperature;
  if (config.maxTokens !== undefined) document.getElementById('max-tokens').value = config.maxTokens;
  if (config.selectionDelay !== undefined) document.getElementById('selection-delay').value = config.selectionDelay;
}

async function saveConfig() {
  const apis = {};
  for (const id of Object.keys(API_DEFS)) {
    apis[id] = {
      name: API_DEFS[id].name,
      endpoint: document.querySelector('.api-field[data-field="endpoint"][data-api="' + id + '"]')?.value || API_DEFS[id].endpoint,
      apiKey: document.querySelector('.api-field[data-field="apiKey"][data-api="' + id + '"]')?.value || '',
      model: document.querySelector('.api-field[data-field="model"][data-api="' + id + '"]')?.value || API_DEFS[id].model,
      temperature: parseFloat(document.querySelector('.api-field[data-field="temperature"][data-api="' + id + '"]')?.value) || 0.3,
      maxTokens: parseInt(document.querySelector('.api-field[data-field="maxTokens"][data-api="' + id + '"]')?.value) || 1000,
    };
  }

  const activeApi = document.querySelector('.api-radio:checked')?.value || 'openai';

  const cfg = {
    activeApi,
    apis,
    sourceLang: document.getElementById('source-lang').value,
    targetLang: document.getElementById('target-lang').value,
    temperature: parseFloat(document.getElementById('temperature').value) || 0.3,
    maxTokens: parseInt(document.getElementById('max-tokens').value) || 1000,
    selectionDelay: parseInt(document.getElementById('selection-delay').value) || 350,
  };

  await chrome.runtime.sendMessage({ type: 'save-config', config: cfg });
  showToast('✓ 设置已保存！');
}

async function resetConfig() {
  if (!confirm('确定要重置所有设置吗？')) return;
  const res = await chrome.runtime.sendMessage({ type: 'get-default-config' });
  if (res.success) {
    await chrome.runtime.sendMessage({ type: 'save-config', config: res.config });
    location.reload();
  }
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2500);
}

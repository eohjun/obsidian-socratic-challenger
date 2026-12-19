const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');

function load(entry, obsidian = {}) {
  const { outputFiles } = buildSync({
    entryPoints: [entry], bundle: true, write: false,
    platform: 'node', format: 'cjs', external: ['obsidian'],
  });
  const mod = { exports: {} };
  const resolve = id => id === 'obsidian' ? obsidian : require(id);
  new Function('module', 'require', outputFiles[0].text)(mod, resolve);
  return mod.exports;
}

async function openPlugin(requestUrl) {
  const { default: Plugin } = load('src/main.ts', {
    Plugin: class {}, Modal: class {}, PluginSettingTab: class {}, requestUrl,
  });
  const plugin = new Plugin();
  plugin.loadData = async () => ({ ai: {
    provider: 'openai', apiKeys: { openai: 'fixture' }, models: { openai: 'gpt-5.4-mini' },
  } });
  plugin.saveData = async () => {};
  await plugin.loadSettings();
  plugin.initializeAIService();
  return plugin;
}

test('clearing a key disables callers that already hold a provider', async () => {
  let calls = 0;
  const plugin = await openPlugin(async () => { calls++; return { json: {} }; });
  const provider = plugin.getCurrentProvider();
  assert.ok(provider.isAvailable());
  plugin.settings.ai.apiKeys.openai = '';
  await plugin.saveSettings();
  assert.equal((await provider.simpleGenerate('test')).success, false);
  assert.equal(calls, 0);
  assert.equal(provider.isAvailable(), false);
});

test('account for usage with the saved model even if settings change during a request', async () => {
  let request;
  const plugin = await openPlugin(async options => {
    request = options;
    return { json: {
      choices: [{ message: { content: 'answer' } }],
      usage: { prompt_tokens: 90, completion_tokens: 10, total_tokens: 100 },
    } };
  });
  const provider = plugin.getCurrentProvider();
  const pending = provider.simpleGenerate('test');
  provider.setModel('gpt-5.4-nano');
  const response = await pending;
  assert.equal(JSON.parse(request.body).model, 'gpt-6.1-terra');
  assert.equal(request.headers.Authorization, 'Bearer fixture');
  assert.equal(response.content, 'answer');
  assert.ok(Math.abs(response.usage.cost - (90 * 1 + 10 * 5) / 1e6) < 1e-12);
});

test('unloading invalidates live references', async () => {
  const plugin = await openPlugin();
  const provider = plugin.getCurrentProvider();
  await plugin.onunload();
  assert.equal(provider.isAvailable(), false);
});

test('Grok no-reasoning survives reload, counts refused usage and blocks over-budget requests', async () => {
  let data = { extra: 1, ai: {
    provider: 'grok', models: { grok: 'grok-4-1-fast-non-reasoning', gemini: 'private-id' },
    apiKeys: { grok: 'fixture' }, budgetLimit: 0.1,
  } };
  let calls = 0;
  const { default: Plugin } = load('src/main.ts', {
    Plugin: class {}, Modal: class {}, PluginSettingTab: class {},
    requestUrl: async req => {
      calls++;
      assert.equal(JSON.parse(req.body).reasoning_effort, 'none');
      return { json: { choices: [{ message: { refusal: 'no', content: 'blocked' } }],
        usage: { prompt_tokens: 200000 } } };
    },
  });
  for (let i = 0; i < 3; i++) {
    const plugin = new Plugin();
    plugin.loadData = async () => structuredClone(data);
    plugin.saveData = async value => { data = structuredClone(value); };
    await plugin.loadSettings();
    plugin.initializeAIService();
    assert.equal(data.ai.models.grok, 'grok-4.3');
    assert.equal(data.ai.models.gemini, 'private-id');
    assert.equal(data.extra, 1);
    if (!i) continue;
    const result = await plugin.getCurrentProvider().simpleGenerate('test');
    assert.equal(result.success, false);
    assert.equal(result.content, '');
    assert.match(result.error, i === 1 ? /refused/ : /budget/);
    assert.equal(data.ai.monthlyUsage.spend, 0.5);
  }
  assert.equal(calls, 1);
});

test('Claude and Gemini authenticate without URL keys and reject incomplete text', async () => {
  const requests = [];
  const plugin = await openPlugin(async req => {
    requests.push(req);
    return { json: { models: [], data: [], stop_reason: 'max_tokens', content: [{ type: 'text', text: 'partial' }],
      candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'partial' }] } }] } };
  });
  for (const provider of ['gemini', 'claude']) {
    plugin.settings.ai.provider = provider;
    plugin.settings.ai.apiKeys[provider] = 'fixture';
    await plugin.saveSettings();
    const adapter = plugin.getCurrentProvider();
    assert.equal(await adapter.testApiKey('fixture'), true);
    const response = await adapter.simpleGenerate('test', 'system');
    assert.equal(response.success, false);
    assert.equal(response.content, '');
    for (const req of requests.splice(0)) {
      assert.doesNotMatch(req.url, /fixture/);
      if (provider === 'gemini') assert.equal(req.headers['x-goog-api-key'], 'fixture');
      else assert.equal(req.headers['anthropic-version'], '2026-10-21');
    }
  }
});

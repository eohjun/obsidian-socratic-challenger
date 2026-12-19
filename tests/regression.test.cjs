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
  assert.equal(JSON.parse(request.body).model, 'gpt-5.4-mini');
  assert.equal(request.headers.Authorization, 'Bearer fixture');
  assert.equal(response.content, 'answer');
  assert.ok(Math.abs(response.usage.cost - (90 * 0.75 + 10 * 4.5) / 1e6) < 1e-12);
});

test('unloading invalidates live references', async () => {
  const plugin = await openPlugin();
  const provider = plugin.getCurrentProvider();
  await plugin.onunload();
  assert.equal(provider.isAvailable(), false);
});

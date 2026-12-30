// tests/transition-helper.test.mjs: pure-Node checks of the
// registerAgentTool() transition helper (../dual-shape.js), specified
// API first (spec draft through PR #445), trial fallback second.
// Run: node tests/transition-helper.test.mjs   (also wired into npm test)
import assert from 'node:assert/strict';

const helper = await import('../dual-shape.js');
const {
  webmcpSurface, toSpecifiedTool, toTrialRegistration,
  toSpecifiedAnnotations, toTrialAnnotations,
  registerAgentTool, executeDiscoveredTool, createToolSource, onToolEvent,
} = helper;

const flat = {
  name: 'search_availability',
  title: 'Search available tables',
  description: 'Find open tables.',
  inputSchema: { type: 'object', properties: { date: { type: 'string' } }, required: ['date'] },
  outputSchema: { type: 'object', properties: { slots: { type: 'array' } }, required: ['slots'] },
  annotations: { readOnlyHint: true, untrustedContentHint: true },
  execute: async () => ({ slots: [] }),
};

// --- annotations: booleans <-> enums, only explicit true maps ---
assert.deepEqual(toSpecifiedAnnotations({ readOnlyHint: true }), { effectHint: 'none' });
assert.deepEqual(toSpecifiedAnnotations({ consequentialHint: true }), { effectHint: 'consequential' });
assert.deepEqual(toSpecifiedAnnotations({ untrustedContentHint: true }), { outputTrustHint: 'untrusted' });
assert.deepEqual(toSpecifiedAnnotations({ debugging: true }), { audienceHint: 'developer' });
assert.equal(toSpecifiedAnnotations({ readOnlyHint: false }), undefined);
assert.deepEqual(toSpecifiedAnnotations({ effectHint: 'modifies' }), { effectHint: 'modifies' });
assert.deepEqual(toTrialAnnotations({ effectHint: 'none' }), { readOnlyHint: true });
assert.deepEqual(toTrialAnnotations({ effectHint: 'consequential', outputTrustHint: 'untrusted' }),
  { consequentialHint: true, untrustedContentHint: true });
assert.deepEqual(toTrialAnnotations({ audienceHint: 'developer' }), { debugging: true });

// --- specified conversion: single object, signal/origins inside ---
const controller = new AbortController();
const specified = toSpecifiedTool(flat, {
  signal: controller.signal, exposedTo: ['https://app.example'],
});
assert.equal(specified.name, 'search_availability');
assert.equal('description' in specified, false, 'flat fields do not leak');
assert.deepEqual(specified.naturalLanguageProperties.annotations,
  { effectHint: 'none', outputTrustHint: 'untrusted' });
assert.equal(specified.signal, controller.signal);
assert.deepEqual(specified.exposedToOrigins, ['https://app.example']);
assert.equal(specified.naturalLanguageProperties.description, 'Find open tables.');

// Already-specified input passes through (enum annotations kept).
const already = toSpecifiedTool({
  name: 'book_table',
  naturalLanguageProperties: {
    description: 'Book.', inputSchema: { type: 'object' },
    outputSchema: { type: 'object' },
    annotations: { effectHint: 'consequential' },
  },
  execute: async () => ({}),
  exposedToOrigins: [],
});
assert.deepEqual(already.naturalLanguageProperties.annotations, { effectHint: 'consequential' });
assert.deepEqual(already.exposedToOrigins, []);

// Missing agent fields throw; no schema is synthesized.
for (const field of ['description', 'inputSchema', 'outputSchema']) {
  const incomplete = { ...flat }; delete incomplete[field];
  assert.throws(() => toSpecifiedTool(incomplete), /needs description, inputSchema and outputSchema/);
}

// --- trial conversion: flat tool + options, boolean annotations ---
const trial = toTrialRegistration({
  name: 'book_table',
  naturalLanguageProperties: {
    title: 'Book', description: 'Book.', inputSchema: { type: 'object' },
    outputSchema: { type: 'object' },
    annotations: { effectHint: 'consequential', outputTrustHint: 'trusted' },
  },
  execute: async () => ({}),
  signal: controller.signal,
  exposedToOrigins: ['https://app.example'],
});
assert.equal(trial.tool.description, 'Book.');
assert.deepEqual(trial.tool.annotations,
  { consequentialHint: true, untrustedContentHint: false });
assert.equal(trial.options.signal, controller.signal);
assert.deepEqual(trial.options.exposedTo, ['https://app.example']);

// Trial conversion does not require outputSchema (optional there).
assert.equal(toTrialRegistration({ name: 'x', description: 'd', execute: async () => ({}) }).tool.outputSchema, undefined);

// --- surface detection + registerAgentTool: specified wins, one arg ---
let specifiedCalls = [];
globalThis.window = {
  toolManager: {
    registerTool: async function (tool) { specifiedCalls.push({ tool, argc: arguments.length }); },
    waitForToolsUntil() {},
  },
};
globalThis.document = {
  modelContext: { registerTool: async () => { throw new Error('trial must not be used'); } },
};
assert.equal(webmcpSurface(), 'specified');
await registerAgentTool(flat, { signal: controller.signal });
assert.equal(specifiedCalls.length, 1);
assert.equal(specifiedCalls[0].argc, 1, 'specified registerTool takes one argument');
assert.equal(specifiedCalls[0].tool.signal, controller.signal);

// Trial fallback when there is no toolManager.
let trialCalls = [];
globalThis.window = {};
globalThis.document = {
  modelContext: {
    registerTool: async (tool, options) => { trialCalls.push({ tool, options }); },
    executeTool: async () => JSON.stringify({ slots: ['19:00'] }),
    getTools: async () => [{ name: 'search_availability' }],
    addEventListener() {}, removeEventListener() {},
  },
};
assert.equal(webmcpSurface(), 'trial');
await registerAgentTool(flat, { exposedToOrigins: ['https://app.example'] });
assert.equal(trialCalls[0].tool.description, 'Find open tables.');
assert.deepEqual(trialCalls[0].tool.annotations,
  { readOnlyHint: true, untrustedContentHint: true });
assert.deepEqual(trialCalls[0].options.exposedTo, ['https://app.example']);

// executeDiscoveredTool normalises the trial JSON string to a value.
assert.deepEqual(
  await executeDiscoveredTool({ name: 'search_availability' }, { date: '2026-11-20' }),
  { slots: ['19:00'] });

// Trial ToolSource shim: tools populate asynchronously, change fires.
const shim = createToolSource(globalThis.window);
assert.deepEqual(shim.tools, []);
await new Promise((resolve) => shim.addEventListener('change', resolve, { once: true }));
assert.deepEqual(shim.tools.map((t) => t.name), ['search_availability']);

// onToolEvent attaches only on the trial surface.
assert.ok(onToolEvent('toolchange', () => {}));

// --- specified execute: value passes through untouched ---
globalThis.window = { toolManager: { registerTool: async () => {} } };
globalThis.document = {};
assert.deepEqual(
  await executeDiscoveredTool({ execute: async () => ({ echo: 'hei' }) }, {}),
  { echo: 'hei' });
assert.equal(onToolEvent('toolactivated', () => {}), null,
  'specified API removed toolactivated; helper attaches nothing');

// No surface at all.
globalThis.window = {}; globalThis.document = {};
assert.equal(webmcpSurface(), null);
await assert.rejects(() => registerAgentTool(flat), /unavailable/);

console.log('transition-helper: all checks passed');

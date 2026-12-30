// probe.js: what does this browser's WebMCP actually support today?
// Run it on a test page in CI, once per browser release. Not for production pages.
// Specified API first (window.toolManager + ToolSource); the trial API
// in Chrome and Edge today is document.modelContext.
import { registerAgentTool } from './adapter.js';

export async function probeWebMCP() {
  const mc = globalThis.document?.modelContext;
  const specified = typeof globalThis.window?.toolManager?.registerTool === 'function';
  const report = {
    api: specified ? 'specified' : mc ? 'trial' : null,
    toolManager: specified,
    toolSource: typeof globalThis.ToolSource === 'function',
    documentModelContext: Boolean(mc),
    legacyNavigatorModelContext: 'modelContext' in (globalThis.navigator ?? {}),
    getTools: typeof mc?.getTools === 'function',
    executeTool: typeof mc?.executeTool === 'function',
    waitForToolsUntil: typeof (globalThis.window?.toolManager ?? mc)?.waitForToolsUntil === 'function',
    resumeTool: typeof mc?.resumeTool === 'function',   // continuations explainer
    outputSchemaReflected: null,
    annotationsKept: null,
    executeOptions: null,
  };
  if (!specified && !mc) return report;
  const controller = new AbortController();
  const name = `probe_${Math.random().toString(36).slice(2, 10)}`;
  try {
    await registerAgentTool({
      name,
      naturalLanguageProperties: {
        description: 'Feature probe for tests. Returns the option names it receives.',
        inputSchema: { type: 'object', properties: {} },
        outputSchema: { type: 'object', properties: { options: { type: 'array' } } },
        annotations: { effectHint: 'none' },
      },
      execute: async (_input, options = {}) => ({ options: Object.keys(options) }),
    }, { signal: controller.signal });
    const tools = typeof ToolSource === 'function'
      ? new ToolSource(window).tools
      : await mc.getTools();
    const tool = tools.find((t) => t.name === name);
    // A Tool always has the attribute. A missing schema is null.
    // Chromium 156 omitted the member, which is also not a schema.
    report.outputSchemaReflected = tool?.outputSchema != null;
    report.annotationsKept = Object.keys(tool?.annotations ?? {}).sort();
    const raw = typeof tool?.execute === 'function' && specified
      ? await tool.execute({})
      : await mc.executeTool(tool, {});
    report.executeOptions = (typeof raw === 'string' ? JSON.parse(raw) : raw).options;
  } finally {
    controller.abort();
  }
  return report;
}

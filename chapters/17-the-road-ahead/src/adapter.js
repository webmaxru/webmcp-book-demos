// adapter.js: the only file that knows both WebMCP APIs.
// Write the specified tool. Register it on window.toolManager where
// present; in Chrome and Edge today, adapt it to the trial API on
// document.modelContext. WebMCP is in origin trials in Google Chrome
// and Microsoft Edge, targeting Chrome 162.
import { checkInput } from './check-input.js';

export function webmcpApi() {
  if (typeof window !== 'undefined'
      && typeof window.toolManager?.registerTool === 'function') {
    return 'specified';
  }
  if (typeof document !== 'undefined'
      && typeof document.modelContext?.registerTool === 'function') {
    return 'trial';
  }
  return null;
}

export async function registerAgentTool(tool, options = {}) {
  const { signal, exposedToOrigins = [] } = options;
  if (webmcpApi() === 'specified') {
    return window.toolManager.registerTool({
      ...tool, exposedToOrigins, ...(signal ? { signal } : {}),
    });
  }
  if (webmcpApi() === 'trial') {
    const nl = tool.naturalLanguageProperties;
    if (!nl) throw new TypeError(`Tool "${tool.name}" is generic and has no trial equivalent`);
    const { title, description, inputSchema, outputSchema, annotations } = nl;
    return document.modelContext.registerTool({
      name: tool.name,
      ...(title ? { title } : {}),
      description, inputSchema, outputSchema,
      ...(annotations ? { annotations: trialAnnotations(annotations) } : {}),
      execute: tool.execute,
    }, { signal, ...(exposedToOrigins.length ? { exposedTo: exposedToOrigins } : {}) });
  }
  throw new TypeError('WebMCP registration is unavailable in this browser');
}

function trialAnnotations(annotations) {
  return {
    readOnlyHint: annotations.effectHint === 'none',
    consequentialHint: annotations.effectHint === 'consequential',
    untrustedContentHint: annotations.outputTrustHint === 'untrusted',
    ...(annotations.audienceHint === 'developer' ? { debugging: true } : {}),
  };
}

// Discover tools: ToolSource in the specified API, getTools() in the trial.
export async function discoverTools(options = {}) {
  if (typeof ToolSource === 'function') {
    return new ToolSource(window, options).tools;
  }
  return document.modelContext.getTools(options);
}

// Run a discovered Tool. tool.execute() resolves to the JSON value;
// the trial executeTool() resolves to a JSON string. Callers see a value.
export async function executeDiscoveredTool(tool, input = {}, options = {}) {
  if (typeof tool?.execute === 'function') return tool.execute(input, options);
  const text = await document.modelContext.executeTool(tool, input, options);
  try { return JSON.parse(text); } catch { return text; }
}

export function waitForToolsUntil(promise) {
  const host = globalThis.window?.toolManager ?? globalThis.document?.modelContext;
  // A synchronous InvalidStateError or NotAllowedError must not skip the
  // caller's return; any other exception propagates.
  try {
    host?.waitForToolsUntil?.(promise);
  } catch (err) {
    if (err?.name !== 'InvalidStateError' && err?.name !== 'NotAllowedError') throw err;
  }
}

export function webmcpAvailable() {
  return webmcpApi() !== null;
}

export function registerCatalog(catalog, { signal, exposedToOrigins } = {}) {
  if (!webmcpAvailable()) return Promise.resolve([]);
  // Callers await done. registerBatch aborts the batch before that promise rejects.
  const done = registerBatch(catalog, { signal, exposedToOrigins });
  waitForToolsUntil(done);
  return done;
}

async function registerBatch(catalog, { signal, exposedToOrigins } = {}) {
  // All or nothing: if one registration fails, the ones before it are rolled back.
  const batch = new AbortController();
  const batchSignal = signal ? AbortSignal.any([signal, batch.signal]) : batch.signal;
  const registered = [];
  try {
    for (const def of catalog) {
      // The catalog stays plain data; the adapter builds the specified tool.
      const tool = {
        name: def.name,
        naturalLanguageProperties: {
          ...(def.title ? { title: def.title } : {}),
          description: def.description,
          inputSchema: def.inputSchema,
          outputSchema: def.outputSchema,
          ...(def.annotations ? { annotations: def.annotations } : {}),
        },
        async execute(input, { signal: callSignal } = {}) {
          // The browser does not check input against inputSchema. We do.
          const problems = checkInput(def.inputSchema, input);
          if (problems.length > 0) {
            return { status: 'error', code: 'INVALID_ARGUMENT', message: problems.join('; ') };
          }
          return def.run(input, { signal: callSignal });
        },
      };
      await registerAgentTool(tool, { signal: batchSignal, exposedToOrigins });
      registered.push(def.name);
    }
  } catch (err) {
    batch.abort();
    throw err;
  }
  return registered;
}

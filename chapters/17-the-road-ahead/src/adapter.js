// adapter.js: the only file that knows the shapes of the WebMCP API.
// Listing 17.2, December 2026 dual-shape text; not run or tested in that pass.
import { checkInput } from './check-input.js';

// December 2026. Neither shape is the only shape.
//
// Chrome trial/stable shape (Chrome 159 stable, Chrome 160 early stable;
// stable scheduled 5 January 2027): flat tools on
// document.modelContext.registerTool() / executeTool() /
// waitForToolsUntil(), with toolchange, toolactivated and toolcancel
// events on document.modelContext.
//
// Spec-text shape (spec text through PR #429, 22 December 2026, accessed
// 23 December 2026): window.toolManager.registerTool() and
// waitForToolsUntil(), toolactivated/toolcancel on window.toolManager,
// a discovered tool runs as tool.execute(input, options) returning
// Promise<DOMString>, and document.modelContext keeps only getTools()
// and ontoolchange. Agent-visible fields move under
// naturalLanguageProperties; that member is optional as a whole (a tool
// without it is a generic tool, not exposed to the browser agent), but
// description, inputSchema and outputSchema are required inside it.
// title and annotations also nest there. exposedTo defaults to [].
//
// No Chrome stable/trial build shipping window.toolManager was verified
// in this pass; an experimental WebMCPv2 flag in Chromium main is the
// primary evidence. This file was text-edited in December 2026 and was
// NOT run, built or tested in that pass. One helper policy, as in the
// book's Listing 5.3: write the tool flat, feature-detect
// window.toolManager first, regroup under naturalLanguageProperties
// there, and throw if description, inputSchema or outputSchema is
// missing. No schema is synthesized. Chrome's flat shape is the fallback.

export function webmcpShape() {
  if (typeof window !== 'undefined'
      && typeof window.toolManager?.registerTool === 'function') {
    return 'spec-tool-manager';
  }
  if (typeof document !== 'undefined'
      && typeof document.modelContext?.registerTool === 'function') {
    return 'chrome-flat';
  }
  return null;
}

// Internal regrouping step for registerAgentTool(). An agent-visible tool
// must declare description, inputSchema and outputSchema. Missing one
// throws. No schema is synthesized (book Chapter 11). A generic tool is
// registered directly without naturalLanguageProperties, not through here.
export function toNaturalLanguageTool(tool) {
  const flat = tool.naturalLanguageProperties
    ? { ...tool, ...tool.naturalLanguageProperties }
    : tool;
  const { title, description, inputSchema, outputSchema, annotations,
          naturalLanguageProperties, ...rest } = flat;
  if (!description || !inputSchema || !outputSchema) {
    throw new TypeError(
      `Tool "${tool.name}" needs description, inputSchema and outputSchema ` +
      'to be exposed to an agent in the toolManager shape');
  }
  return {
    ...rest,
    naturalLanguageProperties: {
      ...(title === undefined ? {} : { title }),
      description, inputSchema, outputSchema,
      ...(annotations === undefined ? {} : { annotations }),
    },
  };
}

export async function registerAgentTool(tool, options = {}) {
  const shape = webmcpShape();
  if (shape === 'chrome-flat') {
    return document.modelContext.registerTool(tool, options);
  }
  if (shape === 'spec-tool-manager') {
    return window.toolManager.registerTool(toNaturalLanguageTool(tool), options);
  }
  throw new TypeError('WebMCP registration is unavailable in this browser');
}

// Run a tool returned by getTools() (not a tool definition: definitions
// also have an execute callback, with a different owner). Both current
// shapes resolve to a string; do not assume a JS-value result yet.
export async function executeDiscoveredTool(tool, input = {}, options = {}) {
  if (webmcpShape() === 'chrome-flat'
      && typeof document.modelContext?.executeTool === 'function') {
    return document.modelContext.executeTool(tool, input, options);
  }
  if (typeof tool?.execute === 'function') return tool.execute(input, options);
  if (typeof document !== 'undefined'
      && typeof document.modelContext?.executeTool === 'function') {
    return document.modelContext.executeTool(tool, input, options);
  }
  throw new TypeError('WebMCP execution is unavailable in this browser');
}

export function waitForToolsUntilDual(promise) {
  const host = webmcpShape() === 'spec-tool-manager'
    ? window.toolManager
    : (typeof document !== 'undefined' ? document.modelContext : undefined);
  // A synchronous InvalidStateError or NotAllowedError must not skip the
  // caller's return; any other exception propagates.
  try {
    host?.waitForToolsUntil?.(promise);
  } catch (err) {
    if (err?.name !== 'InvalidStateError' && err?.name !== 'NotAllowedError') throw err;
  }
}

// toolchange stays on document.modelContext in both shapes.
// toolactivated/toolcancel follow the registration shape.
export function toolEventTarget(type) {
  if (type === 'toolchange') {
    return typeof document !== 'undefined' ? document.modelContext : undefined;
  }
  if (webmcpShape() === 'spec-tool-manager') return window.toolManager;
  return typeof document !== 'undefined' ? document.modelContext : undefined;
}

export function onToolEvent(type, listener, options) {
  const target = toolEventTarget(type);
  target?.addEventListener?.(type, listener, options);
  return target ?? null;
}


export function webmcpAvailable() {
  return webmcpShape() !== null;
}

export function registerCatalog(catalog, { signal, exposedTo } = {}) {
  if (!webmcpAvailable()) return Promise.resolve([]);
  // Callers await done. registerBatch aborts the batch before that promise rejects.
  const done = registerBatch(catalog, { signal, exposedTo });
  waitForToolsUntilDual(done);
  return done;
}

async function registerBatch(catalog, { signal, exposedTo } = {}) {
  // All or nothing: if one registration fails, the ones before it are rolled back.
  const batch = new AbortController();
  const batchSignal = signal ? AbortSignal.any([signal, batch.signal]) : batch.signal;
  const registered = [];
  try {
    for (const def of catalog) {
      const tool = {
        name: def.name,
        title: def.title,
        description: def.description,
        inputSchema: def.inputSchema,
        outputSchema: def.outputSchema,
        annotations: def.annotations,
        async execute(input, { signal: callSignal } = {}) {
          // The browser does not check input against inputSchema. We do.
          const problems = checkInput(def.inputSchema, input);
          if (problems.length > 0) {
            return { status: 'error', code: 'INVALID_ARGUMENT', message: problems.join('; ') };
          }
          return def.run(input, { signal: callSignal });
        },
      };
      const options = { signal: batchSignal };
      if (exposedTo) options.exposedTo = exposedTo;
      await registerAgentTool(tool, options);
      registered.push(def.name);
    }
  } catch (err) {
    batch.abort();
    throw err;
  }
  return registered;
}

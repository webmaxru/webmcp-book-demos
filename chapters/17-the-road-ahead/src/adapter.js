// adapter.js: the only file that knows the WebMCP transition.
// Listing 17.2. One specification, specified API first (spec draft
// through PR #445, 29 December 2026), outgoing trial API as fallback.
// The registerAgentTool() transition helper below is the same code as
// fjord-table/dual-shape.js (Listing 5.3's companion); see that file's
// header for the full specified-vs-trial pin.
import { checkInput } from './check-input.js';

export function webmcpSurface() {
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

// Deprecated alias, kept for existing imports. Values are the new
// 'specified' | 'trial' | null, not the old shape names.
export function webmcpShape() {
  return webmcpSurface();
}

// Boolean (trial) or enum (specified) annotations -> specified enums.
export function toSpecifiedAnnotations(annotations) {
  if (!annotations) return undefined;
  const out = {};
  if (annotations.effectHint !== undefined) out.effectHint = annotations.effectHint;
  else if (annotations.consequentialHint) out.effectHint = 'consequential';
  else if (annotations.readOnlyHint) out.effectHint = 'none';
  if (annotations.outputTrustHint !== undefined) {
    out.outputTrustHint = annotations.outputTrustHint;
  } else if (annotations.untrustedContentHint) out.outputTrustHint = 'untrusted';
  if (annotations.audienceHint !== undefined) out.audienceHint = annotations.audienceHint;
  else if (annotations.debugging) out.audienceHint = 'developer';
  return Object.keys(out).length ? out : undefined;
}

// Enum (specified) or boolean (trial) annotations -> trial booleans.
export function toTrialAnnotations(annotations) {
  if (!annotations) return undefined;
  const out = {};
  for (const key of ['readOnlyHint', 'untrustedContentHint',
                     'consequentialHint', 'debugging']) {
    if (annotations[key] !== undefined) out[key] = annotations[key];
  }
  if (annotations.effectHint === 'none') out.readOnlyHint = true;
  if (annotations.effectHint === 'consequential') out.consequentialHint = true;
  if (annotations.outputTrustHint === 'untrusted') out.untrustedContentHint = true;
  if (annotations.outputTrustHint === 'trusted') out.untrustedContentHint = false;
  if (annotations.audienceHint === 'developer') out.debugging = true;
  return Object.keys(out).length ? out : undefined;
}

function agentFields(tool) {
  const nlp = tool.naturalLanguageProperties ?? {};
  return {
    title: tool.title ?? nlp.title,
    description: tool.description ?? nlp.description,
    inputSchema: tool.inputSchema ?? nlp.inputSchema,
    outputSchema: tool.outputSchema ?? nlp.outputSchema,
    annotations: tool.annotations ?? nlp.annotations,
  };
}

function requireAgentFields(tool, fields) {
  if (!fields.description || !fields.inputSchema || !fields.outputSchema) {
    throw new TypeError(
      `Tool "${tool.name}" needs description, inputSchema and outputSchema ` +
      'to be exposed to the browser agent');
  }
}

// Flat or specified tool (+ trial-style options) -> the single
// ToolManagerTool argument of the specified registerTool(tool).
export function toSpecifiedTool(tool, options = {}) {
  const fields = agentFields(tool);
  requireAgentFields(tool, fields);
  const annotations = toSpecifiedAnnotations(fields.annotations);
  const signal = options.signal ?? tool.signal;
  const exposedToOrigins =
    options.exposedToOrigins ?? options.exposedTo ?? tool.exposedToOrigins;
  const composedUnderAncestorOrigins =
    options.composedUnderAncestorOrigins ?? tool.composedUnderAncestorOrigins;
  return {
    name: tool.name,
    naturalLanguageProperties: {
      ...(fields.title === undefined ? {} : { title: fields.title }),
      description: fields.description,
      inputSchema: fields.inputSchema,
      outputSchema: fields.outputSchema,
      ...(annotations === undefined ? {} : { annotations }),
    },
    execute: tool.execute,
    ...(exposedToOrigins === undefined ? {} : { exposedToOrigins }),
    ...(composedUnderAncestorOrigins === undefined
      ? {} : { composedUnderAncestorOrigins }),
    ...(signal === undefined ? {} : { signal }),
  };
}

// Deprecated alias: the old name for the regrouping step above.
export function toNaturalLanguageTool(tool, options = {}) {
  return toSpecifiedTool(tool, options);
}

// Flat or specified tool (+ options) -> { tool, options } for the trial
// document.modelContext.registerTool(tool, options).
export function toTrialRegistration(tool, options = {}) {
  const fields = agentFields(tool);
  // No requireAgentFields here: on the trial API outputSchema is
  // optional, so a flat tool registers as written. The specified API
  // is where description/inputSchema/outputSchema are all required.
  const annotations = toTrialAnnotations(fields.annotations);
  const signal = options.signal ?? tool.signal;
  const exposedTo = options.exposedTo ?? options.exposedToOrigins
    ?? tool.exposedToOrigins;
  return {
    tool: {
      name: tool.name,
      ...(fields.title === undefined ? {} : { title: fields.title }),
      ...(fields.description === undefined ? {} : { description: fields.description }),
      ...(fields.inputSchema === undefined ? {} : { inputSchema: fields.inputSchema }),
      ...(fields.outputSchema === undefined ? {} : { outputSchema: fields.outputSchema }),
      ...(annotations === undefined ? {} : { annotations }),
      execute: tool.execute,
    },
    options: {
      ...(signal === undefined ? {} : { signal }),
      ...(exposedTo === undefined ? {} : { exposedTo }),
    },
  };
}

// Register one agent-visible tool, specified API first, trial fallback.
// `options` accepts { signal, exposedToOrigins } (specified names) and
// the trial alias { exposedTo }; both are translated as needed.
export async function registerAgentTool(tool, options = {}) {
  const surface = webmcpSurface();
  if (surface === 'specified') {
    return window.toolManager.registerTool(toSpecifiedTool(tool, options));
  }
  if (surface === 'trial') {
    const trial = toTrialRegistration(tool, options);
    return document.modelContext.registerTool(trial.tool, trial.options);
  }
  throw new TypeError('WebMCP registration is unavailable in this browser');
}

// Observe a window's tools. Specified: a real ToolSource (tools starts
// empty and is populated asynchronously, firing 'change'). Trial: a
// small shim with the same { tools, addEventListener('change') } surface
// over getTools() + toolchange, so callers write one code path.
// Aborting options.signal stops observation (specified semantics).
export function createToolSource(sourceWindow = window, options = {}) {
  if (typeof ToolSource === 'function') {
    return new ToolSource(sourceWindow, options);
  }
  const mc = typeof document !== 'undefined' ? document.modelContext : undefined;
  if (typeof mc?.getTools !== 'function') {
    throw new TypeError('WebMCP discovery is unavailable in this browser');
  }
  const target = new EventTarget();
  const source = {
    source: sourceWindow,
    tools: Object.freeze([]),
    onchange: null,
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
  };
  let stopped = false;
  const refresh = async () => {
    if (stopped) return;
    const tools = await mc.getTools(
      options.fromOrigins ? { fromOrigins: options.fromOrigins } : undefined);
    if (stopped) return;
    source.tools = Object.freeze([...tools]);
    target.dispatchEvent(new Event('change'));
    source.onchange?.(new Event('change'));
  };
  mc.addEventListener?.('toolchange', refresh);
  options.signal?.addEventListener('abort', () => {
    stopped = true;
    mc.removeEventListener?.('toolchange', refresh);
    if (source.tools.length) {
      source.tools = Object.freeze([]);
      target.dispatchEvent(new Event('change'));
      source.onchange?.(new Event('change'));
    }
  }, { once: true });
  refresh();
  return source;
}

// Run a discovered tool (from ToolSource.tools or trial getTools(); not a
// tool definition). Always resolves to the tool's *value*: the specified
// tool.execute() already resolves to the JSON value (or a structured
// clone for generic tools); the trial executeTool() resolves to a JSON
// string, which is parsed here so callers see one return type.
export async function executeDiscoveredTool(tool, input = {}, options = {}) {
  let result;
  if (typeof tool?.execute === 'function'
      && webmcpSurface() !== 'trial') {
    result = await tool.execute(input, options);
  } else if (typeof document !== 'undefined'
      && typeof document.modelContext?.executeTool === 'function') {
    result = await document.modelContext.executeTool(tool, input, options);
  } else if (typeof tool?.execute === 'function') {
    result = await tool.execute(input, options);
  } else {
    throw new TypeError('WebMCP execution is unavailable in this browser');
  }
  if (typeof result === 'string') {
    try { return JSON.parse(result); } catch { return result; }
  }
  return result;
}

export function waitForToolsUntil(promise) {
  const host = webmcpSurface() === 'specified'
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

// Deprecated alias, kept for existing imports.
export function waitForToolsUntilDual(promise) {
  return waitForToolsUntil(promise);
}

// Trial-only lifecycle events. The specified API removed
// toolactivated/toolcancel and replaced toolchange with ToolSource
// 'change' (use createToolSource). On the specified surface this
// returns null and attaches nothing, rather than pretending the events
// exist; on the trial surface it attaches to document.modelContext.
export function onToolEvent(type, listener, options) {
  if (webmcpSurface() !== 'trial') return null;
  const target = document.modelContext;
  target?.addEventListener?.(type, listener, options);
  return target ?? null;
}

export function webmcpAvailable() {
  return webmcpSurface() !== null;
}

export function registerCatalog(catalog, { signal, exposedToOrigins, exposedTo } = {}) {
  if (!webmcpAvailable()) return Promise.resolve([]);
  // Callers await done. registerBatch aborts the batch before that promise rejects.
  const done = registerBatch(catalog, { signal, exposedToOrigins: exposedToOrigins ?? exposedTo });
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
      if (exposedToOrigins) options.exposedToOrigins = exposedToOrigins;
      await registerAgentTool(tool, options);
      registered.push(def.name);
    }
  } catch (err) {
    batch.abort();
    throw err;
  }
  return registered;
}

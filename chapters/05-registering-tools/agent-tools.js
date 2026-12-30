// agent-tools.js: the registerAgentTool() transition helper Listing 5.7
// imports. Not itself a book listing. Same specified-first policy and
// code as Listing 5.3's companion (fjord-table/dual-shape.js; see its
// header for the spec pin through PR #445): write the tool flat or
// specified, prefer window.toolManager.registerTool(tool), fall back
// to the outgoing trial document.modelContext, throw if description,
// inputSchema or outputSchema is missing. Self-contained so
// wait-for-tools.js runs as printed in this folder.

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
async function registerAgentToolRaw(tool, options = {}) {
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

function waitForToolsUntilTransition(promise) {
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
  return waitForToolsUntilTransition(promise);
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


export const webmcpAvailable = webmcpSurface() !== null;

if (!webmcpAvailable && typeof window !== 'undefined' && !window.isSecureContext) {
  console.info('WebMCP needs a secure context (HTTPS or localhost).');
}

// Registers one tool. Resolves to true if it was registered, false
// otherwise (Listing 5.3 semantics; Listing 5.7 counts false as failure).
export async function registerAgentTool(tool, options = {}) {
  if (!webmcpAvailable) return false;
  try {
    await registerAgentToolRaw(tool, options);
    return true;
  } catch (err) {
    if (err instanceof TypeError && /needs description/.test(err.message)) throw err;
    if (options.signal?.aborted) return false;
    console.warn(`WebMCP: "${tool.name}" was not registered`, err.name, err.message);
    return false;
  }
}

// Listing 5.7's waitForToolsUntil: the raw host call. Unlike the
// transition helper's version above, a synchronous InvalidStateError
// or NotAllowedError propagates — Listing 5.7 catches those two names
// itself and decides whether it may skip the return.
export function waitForToolsUntil(promise) {
  const host = webmcpSurface() === 'specified'
    ? window.toolManager
    : (typeof document !== 'undefined' ? document.modelContext : undefined);
  host?.waitForToolsUntil?.(promise);
}

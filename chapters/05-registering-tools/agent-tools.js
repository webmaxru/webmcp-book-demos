// agent-tools.js: the dual-shape registration helper Listing 5.7 imports.
// Not itself a book listing. It carries the same policy as Listing 5.3
// (fjord-table/agent-tools.js, which wraps fjord-table/dual-shape.js):
// write the tool flat, feature-detect window.toolManager first, regroup
// under naturalLanguageProperties there, and throw if description,
// inputSchema or outputSchema is missing. No schema is synthesized.
// Chrome's flat document.modelContext shape is the fallback. This copy is
// self-contained so wait-for-tools.js runs as printed in this folder, and
// it adds the waitForToolsUntil() home-picker Listing 5.7 calls.

function webmcpShape() {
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

export const webmcpAvailable = webmcpShape() !== null;

if (!webmcpAvailable && typeof window !== 'undefined' && !window.isSecureContext) {
  console.info('WebMCP needs a secure context (HTTPS or localhost).');
}

// Internal regrouping step. An agent-visible tool must declare
// description, inputSchema and outputSchema. Missing one throws.
function toNaturalLanguageTool(tool) {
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

async function registerAgentToolRaw(tool, options = {}) {
  const shape = webmcpShape();
  if (shape === 'spec-tool-manager') {
    return window.toolManager.registerTool(toNaturalLanguageTool(tool), options);
  }
  if (shape === 'chrome-flat') {
    return document.modelContext.registerTool(tool, options);
  }
  throw new TypeError('WebMCP registration is unavailable in this browser');
}

// Registers one tool. Resolves to true if it was registered, false
// otherwise (Listing 5.3 semantics; Listing 5.7 counts false as failure).
export async function registerAgentTool(tool, options = {}) {
  if (!webmcpAvailable) return false;
  try {
    await registerAgentToolRaw(tool, options);
    return true;
  } catch (err) {
    // A missing description/inputSchema/outputSchema is a programming
    // error. It throws. It is not a platform failure.
    if (err instanceof TypeError && /needs description/.test(err.message)) throw err;
    // The view closed (signal aborted) before registration finished: not an error.
    if (options.signal?.aborted) return false;
    console.warn(`WebMCP: "${tool.name}" was not registered`, err.name, err.message);
    return false;
  }
}

// waitForToolsUntil() lives with registration: window.toolManager in spec
// text, document.modelContext in Chrome's trial shape. The optional call
// does nothing on builds without the method. A synchronous
// InvalidStateError or NotAllowedError propagates to the caller, which
// decides whether it may skip the return (Listing 5.7 catches those two).
export function waitForToolsUntil(promise) {
  const host = webmcpShape() === 'spec-tool-manager'
    ? window.toolManager
    : (typeof document !== 'undefined' ? document.modelContext : undefined);
  host?.waitForToolsUntil?.(promise);
}

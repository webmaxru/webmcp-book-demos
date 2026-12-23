let controller;

// Dual-shape registration, as in Chapter 9: flat on document.modelContext
// (Chrome's trial), regrouped on window.toolManager (December draft).
function registerAgentTool(tool, options) {
  if (typeof window.toolManager?.registerTool === 'function') {
    const { name, title, description, inputSchema, outputSchema, annotations, execute } = tool;
    if (!description || !inputSchema || !outputSchema) {
      throw new TypeError(
        `Tool "${name}" needs description, inputSchema and outputSchema ` +
        'to be exposed to an agent in the toolManager shape');
    }
    return window.toolManager.registerTool({
      name,
      naturalLanguageProperties: { title, description, inputSchema, outputSchema, annotations },
      execute
    }, options);
  }
  return document.modelContext.registerTool(tool, options);
}

export function onRouteChange(route) {
  // Unregister the previous route's tools.
  controller?.abort();
  controller = new AbortController();

  // allSettled, not all: one rejection must not end the wait early.
  // A rejected registerTool() leaves the tools that succeeded.
  const toolsUpdated = Promise.allSettled(route.tools.map((tool) =>
    registerAgentTool(tool, { signal: controller.signal })
  ));

  // waitForToolsUntil lives with registration: toolManager in the draft,
  // document.modelContext in Chrome 160. A synchronous InvalidStateError
  // or NotAllowedError must not skip the return.
  const home = window.toolManager ?? document.modelContext;
  try {
    home.waitForToolsUntil?.(toolsUpdated);
  } catch (err) {
    if (err?.name !== 'InvalidStateError' && err?.name !== 'NotAllowedError') throw err;
  }
  return toolsUpdated;
}

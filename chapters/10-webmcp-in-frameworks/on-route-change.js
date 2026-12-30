let controller;

// Transition registration, as in Listing 5.3: write the specified tool,
// register on window.toolManager where present, adapt to the trial API
// in Chrome and Edge today.
function registerAgentTool(tool, options = {}) {
  const { signal, exposedToOrigins = [] } = options;
  if (window.toolManager?.registerTool) {
    return window.toolManager.registerTool({
      ...tool, exposedToOrigins, ...(signal ? { signal } : {}),
    });
  }
  const nl = tool.naturalLanguageProperties;
  if (!nl) throw new TypeError(`Tool "${tool.name}" is generic and has no trial equivalent`);
  const { title, description, inputSchema, outputSchema, annotations } = nl;
  return document.modelContext.registerTool({
    name: tool.name,
    ...(title ? { title } : {}),
    description, inputSchema, outputSchema,
    ...(annotations ? { annotations: trialAnnotations(annotations) } : {}),
    execute: tool.execute,
  }, { signal, exposedTo: exposedToOrigins });
}

function trialAnnotations(annotations) {
  return {
    readOnlyHint: annotations.effectHint === 'none',
    consequentialHint: annotations.effectHint === 'consequential',
    untrustedContentHint: annotations.outputTrustHint === 'untrusted',
    ...(annotations.audienceHint === 'developer' ? { debugging: true } : {}),
  };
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

  // waitForToolsUntil lives on window.toolManager in the specified API
  // (document.modelContext in the trial API). A synchronous
  // InvalidStateError or NotAllowedError must not skip the return.
  const home = window.toolManager ?? document.modelContext;
  try {
    home?.waitForToolsUntil?.(toolsUpdated);
  } catch (err) {
    if (err?.name !== 'InvalidStateError' && err?.name !== 'NotAllowedError') throw err;
  }
  return toolsUpdated;
}

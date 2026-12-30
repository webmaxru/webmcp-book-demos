let controller;

// Transition registration, as in Chapter 9: specified API first
// (window.toolManager.registerTool(tool), one argument), outgoing
// trial API (document.modelContext, flat) as fallback.
function specifiedAnnotations(annotations) {
  if (!annotations) return undefined;
  const out = {};
  if (annotations.effectHint !== undefined) out.effectHint = annotations.effectHint;
  else if (annotations.consequentialHint) out.effectHint = 'consequential';
  else if (annotations.readOnlyHint) out.effectHint = 'none';
  if (annotations.outputTrustHint !== undefined) out.outputTrustHint = annotations.outputTrustHint;
  else if (annotations.untrustedContentHint) out.outputTrustHint = 'untrusted';
  if (annotations.audienceHint !== undefined) out.audienceHint = annotations.audienceHint;
  else if (annotations.debugging) out.audienceHint = 'developer';
  return Object.keys(out).length ? out : undefined;
}

async function registerAgentTool(tool, options = {}) {
  const nlp = tool.naturalLanguageProperties ?? {};
  const title = tool.title ?? nlp.title;
  const description = tool.description ?? nlp.description;
  const inputSchema = tool.inputSchema ?? nlp.inputSchema;
  const outputSchema = tool.outputSchema ?? nlp.outputSchema;
  const annotations = tool.annotations ?? nlp.annotations;
  // Specified API first: one argument, signal/exposedToOrigins inside
  // the tool, enum annotations. Trial fallback: flat tool + options.
  if (typeof window.toolManager?.registerTool === 'function') {
    if (!description || !inputSchema || !outputSchema) {
      throw new TypeError(
        `Tool "${tool.name}" needs description, inputSchema and outputSchema ` +
        'to be exposed to the browser agent');
    }
    const signal = options.signal ?? tool.signal;
    const exposedToOrigins = options.exposedToOrigins ?? options.exposedTo
      ?? tool.exposedToOrigins;
    const specified = specifiedAnnotations(annotations);
    return window.toolManager.registerTool({
      name: tool.name,
      naturalLanguageProperties: {
        ...(title === undefined ? {} : { title }),
        description, inputSchema, outputSchema,
        ...(specified === undefined ? {} : { annotations: specified }),
      },
      execute: tool.execute,
      ...(exposedToOrigins === undefined ? {} : { exposedToOrigins }),
      ...(signal === undefined ? {} : { signal }),
    });
  }
  return document.modelContext.registerTool(
    { name: tool.name, title, description, inputSchema, outputSchema,
      annotations, execute: tool.execute },
    { signal: options.signal ?? tool.signal,
      exposedTo: options.exposedTo ?? options.exposedToOrigins
        ?? tool.exposedToOrigins });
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

  // waitForToolsUntil lives with registration: window.toolManager in
  // the specified API, document.modelContext in the trial API. A synchronous InvalidStateError
  // or NotAllowedError must not skip the return.
  const home = window.toolManager ?? document.modelContext;
  try {
    home.waitForToolsUntil?.(toolsUpdated);
  } catch (err) {
    if (err?.name !== 'InvalidStateError' && err?.name !== 'NotAllowedError') throw err;
  }
  return toolsUpdated;
}

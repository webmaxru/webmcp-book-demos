// agent-tools.js (support file, not a listing): the transition helper
// from Listing 5.3. Write the specified tool; register it on
// window.toolManager where present, adapt it to the trial API in
// Chrome and Edge today.
export async function registerAgentTool(tool, options = {}) {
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
  }, { signal, ...(exposedToOrigins.length ? { exposedTo: exposedToOrigins } : {}) });
}

function trialAnnotations(annotations) {
  return {
    readOnlyHint: annotations.effectHint === 'none',
    consequentialHint: annotations.effectHint === 'consequential',
    untrustedContentHint: annotations.outputTrustHint === 'untrusted',
    ...(annotations.audienceHint === 'developer' ? { debugging: true } : {}),
  };
}

export async function executeAgentTool(tool, input, options = {}) {
  if (typeof tool.execute === 'function') return tool.execute(input, options);
  const json = await document.modelContext.executeTool(tool, input, options);
  return typeof json === 'string' ? JSON.parse(json) : json;
}

export function hasWebMCP() {
  return typeof window.toolManager?.registerTool === 'function'
    || typeof document.modelContext?.registerTool === 'function';
}

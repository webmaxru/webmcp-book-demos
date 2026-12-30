// Write the specified tool. Register it on window.toolManager where
// present; in Chrome and Edge today, adapt it to the trial API on
// document.modelContext. Feature-detect the API, never a version.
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

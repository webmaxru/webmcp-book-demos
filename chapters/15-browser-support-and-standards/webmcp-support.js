// webmcp-support.js: detect WebMCP without assuming which API you are on.
// The specified API is window.toolManager + ToolSource. The trial API in
// Chrome and Edge today is document.modelContext.
export function detectWebMCP(win = globalThis) {
  const doc = win.document;
  const specified = typeof win.toolManager?.registerTool === 'function';
  const trial = typeof doc?.modelContext?.registerTool === 'function';
  const policy = doc?.permissionsPolicy ?? doc?.featurePolicy;
  // Specified feature name first, trial spelling second.
  const feature = policy?.features().includes('tool-composition')
    ? 'tool-composition'
    : policy?.features().includes('tools') ? 'tools' : null;
  return {
    api: specified ? 'specified' : trial ? 'trial' : null,
    available: specified || trial,
    secureContext: !!win.isSecureContext,
    discovery: typeof win.ToolSource === 'function' ? 'ToolSource'
      : trial ? 'getTools' : null,
    // true or false when the browser knows the policy feature; null when it doesn't.
    policyAllows: feature ? policy.allowsFeature(feature) : null,
    // A pre-May-2026 build exposed navigator.modelContext; see Appendix D.
    legacyNavigator: 'modelContext' in (win.navigator ?? {}),
  };
}

// Register tools only where the platform supports them; the page works either way.
// Tools are written in the specified form. The helper below is
// Listing 5.3's policy: specified API first, trial API in Chrome and
// Edge today.
async function registerAgentTool(tool, { signal } = {}, win = globalThis) {
  if (win.toolManager?.registerTool) {
    return win.toolManager.registerTool({
      ...tool, ...(signal ? { signal } : {}),
    });
  }
  const nl = tool.naturalLanguageProperties;
  if (!nl) throw new TypeError(`Tool "${tool.name}" is generic and has no trial equivalent`);
  const { title, description, inputSchema, outputSchema, annotations } = nl;
  return win.document.modelContext.registerTool({
    name: tool.name,
    ...(title ? { title } : {}),
    description, inputSchema, outputSchema,
    ...(annotations ? { annotations: {
      readOnlyHint: annotations.effectHint === 'none',
      consequentialHint: annotations.effectHint === 'consequential',
      untrustedContentHint: annotations.outputTrustHint === 'untrusted',
      ...(annotations.audienceHint === 'developer' ? { debugging: true } : {}),
    } } : {}),
    execute: tool.execute,
  }, { signal });
}
export async function registerIfSupported(tools, { signal } = {}, win = globalThis) {
  const support = detectWebMCP(win);
  const registered = [];
  if (!support.available || support.policyAllows === false) return { registered, support };
  for (const tool of tools) {
    try {
      await registerAgentTool(tool, { signal }, win);
      registered.push(tool.name);
    } catch (err) {
      console.warn(`WebMCP: "${tool.name}" was not registered (${err.name}: ${err.message})`);
    }
  }
  return { registered, support };
}

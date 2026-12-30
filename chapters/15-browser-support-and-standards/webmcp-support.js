// webmcp-support.js: detect WebMCP without assuming which build you are on.
// One specification, still evolving: 'specified' is where the spec is
// (window.toolManager + ToolSource, spec draft through PR #445);
// 'trial' is the outgoing Chrome/Edge origin-trial API
// (document.modelContext). Prefer the specified surface when both exist.
export function detectWebMCP(win = globalThis) {
  const doc = win.document;
  const mc = doc && 'modelContext' in doc ? doc.modelContext : null;
  const tm = 'toolManager' in win ? win.toolManager : null;
  const policy = doc?.permissionsPolicy ?? doc?.featurePolicy;
  const features = policy ? policy.features() : [];
  // Specified policy name first; the trial API called it "tools".
  const policyName = features.includes('tool-composition') ? 'tool-composition'
    : features.includes('tools') ? 'tools' : null;
  const methodsOn = (obj, names) =>
    obj ? names.filter((m) => typeof obj[m] === 'function') : [];
  const eventsOn = (obj, names) =>
    obj ? names.filter((e) => `on${e}` in obj) : [];
  const surface = typeof tm?.registerTool === 'function' ? 'specified'
    : typeof mc?.registerTool === 'function' ? 'trial' : null;
  return {
    surface,
    // Deprecated alias: 'toolManager' | 'modelContext' | null.
    shape: surface === 'specified' ? 'toolManager'
      : surface === 'trial' ? 'modelContext' : null,
    available: surface !== null,
    secureContext: !!win.isSecureContext,
    toolSource: typeof win.ToolSource === 'function',
    modelContextMethods: methodsOn(mc,
      ['registerTool', 'getTools', 'executeTool', 'waitForToolsUntil']),
    toolManagerMethods: methodsOn(tm, ['registerTool', 'waitForToolsUntil']),
    // Trial-only events; the specified API removed all three
    // (discovery change is ToolSource's 'change' event).
    modelContextEvents: eventsOn(mc, ['toolchange', 'toolactivated', 'toolcancel']),
    toolManagerEvents: eventsOn(tm, ['toolactivated', 'toolcancel']),
    policyName,
    // true or false when the browser knows the policy; null when it doesn't.
    policyAllows: policyName ? policy.allowsFeature(policyName) : null,
    // A pre-May-2026 build exposed navigator.modelContext; see Appendix D.
    legacyNavigator: 'modelContext' in (win.navigator ?? {}),
  };
}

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

// Register tools only where the platform supports them; the page works either way.
export async function registerIfSupported(tools, { signal } = {}, win = globalThis) {
  const support = detectWebMCP(win);
  const registered = [];
  if (!support.available || support.policyAllows === false) return { registered, support };
  for (const tool of tools) {
    try {
      const nlp = tool.naturalLanguageProperties ?? {};
      const title = tool.title ?? nlp.title;
      const description = tool.description ?? nlp.description;
      const inputSchema = tool.inputSchema ?? nlp.inputSchema;
      const outputSchema = tool.outputSchema ?? nlp.outputSchema;
      const annotations = tool.annotations ?? nlp.annotations;
      if (support.surface === 'specified') {
        if (!description || !inputSchema || !outputSchema) {
          throw new TypeError(
            `Tool "${tool.name}" needs description, inputSchema and outputSchema ` +
            'to be exposed to the browser agent');
        }
        const specified = specifiedAnnotations(annotations);
        // One argument; signal lives inside the tool.
        await win.toolManager.registerTool({
          name: tool.name,
          naturalLanguageProperties: {
            ...(title === undefined ? {} : { title }),
            description, inputSchema, outputSchema,
            ...(specified === undefined ? {} : { annotations: specified }),
          },
          execute: tool.execute,
          ...(signal === undefined ? {} : { signal }),
        });
      } else {
        await win.document.modelContext.registerTool(
          { name: tool.name, title, description, inputSchema, outputSchema,
            annotations, execute: tool.execute },
          { signal });
      }
      registered.push(tool.name);
    } catch (err) {
      console.warn(`WebMCP: "${tool.name}" was not registered (${err.name}: ${err.message})`);
    }
  }
  return { registered, support };
}

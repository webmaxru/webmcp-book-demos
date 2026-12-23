// webmcp-support.js: detect WebMCP without assuming which build you are on.
export function detectWebMCP(win = globalThis) {
  const doc = win.document;
  const mc = doc && 'modelContext' in doc ? doc.modelContext : null;
  const tm = 'toolManager' in win ? win.toolManager : null;
  const policy = doc?.permissionsPolicy ?? doc?.featurePolicy;
  const knowsTools = !!policy && policy.features().includes('tools');
  const methodsOn = (obj, names) =>
    obj ? names.filter((m) => typeof obj[m] === 'function') : [];
  const eventsOn = (obj, names) =>
    obj ? names.filter((e) => `on${e}` in obj) : [];
  return {
    // Which registration home this build offers. 'toolManager' is the
    // December draft shape, 'modelContext' is Chrome's trial shape.
    shape: typeof tm?.registerTool === 'function' ? 'toolManager'
      : typeof mc?.registerTool === 'function' ? 'modelContext' : null,
    available: typeof tm?.registerTool === 'function' ||
      typeof mc?.registerTool === 'function',
    secureContext: !!win.isSecureContext,
    modelContextMethods: methodsOn(mc,
      ['registerTool', 'getTools', 'executeTool', 'waitForToolsUntil']),
    toolManagerMethods: methodsOn(tm, ['registerTool', 'waitForToolsUntil']),
    modelContextEvents: eventsOn(mc, ['toolchange', 'toolactivated', 'toolcancel']),
    toolManagerEvents: eventsOn(tm, ['toolactivated', 'toolcancel']),
    // true or false when the browser knows the "tools" policy; null when it doesn't.
    policyAllows: knowsTools ? policy.allowsFeature('tools') : null,
    // A pre-May-2026 build exposed navigator.modelContext; see Appendix D.
    legacyNavigator: 'modelContext' in (win.navigator ?? {}),
  };
}

// Register tools only where the platform supports them; the page works either way.
export async function registerIfSupported(tools, { signal } = {}, win = globalThis) {
  const support = detectWebMCP(win);
  const registered = [];
  if (!support.available || support.policyAllows === false) return { registered, support };
  for (const tool of tools) {
    try {
      if (support.shape === 'toolManager') {
        const { name, title, description, inputSchema, outputSchema, annotations, execute } = tool;
        if (!description || !inputSchema || !outputSchema) {
          throw new TypeError(
            `Tool "${name}" needs description, inputSchema and outputSchema ` +
            'to be exposed to an agent in the toolManager shape');
        }
        await win.toolManager.registerTool({
          name,
          naturalLanguageProperties: { title, description, inputSchema, outputSchema, annotations },
          execute
        }, { signal });
      } else {
        await win.document.modelContext.registerTool(tool, { signal });
      }
      registered.push(tool.name);
    } catch (err) {
      console.warn(`WebMCP: "${tool.name}" was not registered (${err.name}: ${err.message})`);
    }
  }
  return { registered, support };
}

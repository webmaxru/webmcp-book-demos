// Paste into the DevTools console on the page you are working on.
// Specified API first (toolManager + ToolSource); trial API second
// (document.modelContext). One specification, still evolving.
({
  secureContext: window.isSecureContext,
  surface: typeof window.toolManager?.registerTool === 'function' ? 'specified'
    : typeof document.modelContext?.registerTool === 'function' ? 'trial' : null,
  toolManager: typeof window.toolManager?.registerTool,
  toolSource: typeof ToolSource,
  modelContext: typeof document.modelContext?.registerTool,
  getTools: typeof document.modelContext?.getTools,
  executeTool: typeof document.modelContext?.executeTool,
  toolCompositionPolicy: document.featurePolicy?.allowsFeature('tool-composition') ?? 'unknown',
  toolsPolicy: document.featurePolicy?.allowsFeature('tools') ?? 'unknown'
})

// Paste into the DevTools console on the page you are working on.
({
  secureContext: window.isSecureContext,
  webmcp: 'modelContext' in document,
  registerTool: typeof document.modelContext?.registerTool,
  toolManager: typeof window.toolManager?.registerTool,
  getTools: typeof document.modelContext?.getTools,
  executeTool: typeof document.modelContext?.executeTool,
  toolsPolicy: document.featurePolicy?.allowsFeature('tools') ?? 'unknown'
})

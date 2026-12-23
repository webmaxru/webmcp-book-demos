// Register a flat tool definition in whichever shape the browser offers.
// Feature-detect the home. Never sniff a browser version.
export function registerAgentTool(tool, options = {}) {
  const {
    name, title, description, inputSchema, outputSchema, annotations, execute,
  } = tool;
  if (typeof window.toolManager?.registerTool === 'function') {
    if (!description || !inputSchema || !outputSchema) {
      throw new TypeError(
        `Tool "${name}" needs description, inputSchema and outputSchema ` +
        'to be exposed to the browser agent.',
      );
    }
    return window.toolManager.registerTool(
      {
        name,
        naturalLanguageProperties: {
          title, description, inputSchema, outputSchema, annotations,
        },
        execute,
      },
      options,
    );
  }
  return document.modelContext.registerTool(tool, options);
}

// Register one agent-visible tool, specified API first. One WebMCP
// specification, still evolving: window.toolManager.registerTool(tool)
// (one argument; signal/exposedToOrigins inside the tool) is where the
// spec is; document.modelContext.registerTool(tool, options) is the
// outgoing Chrome/Edge origin-trial API. Feature-detect the surface.
// Never sniff a browser version.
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

export function registerAgentTool(tool, options = {}) {
  const nlp = tool.naturalLanguageProperties ?? {};
  const title = tool.title ?? nlp.title;
  const description = tool.description ?? nlp.description;
  const inputSchema = tool.inputSchema ?? nlp.inputSchema;
  const outputSchema = tool.outputSchema ?? nlp.outputSchema;
  const annotations = tool.annotations ?? nlp.annotations;
  if (typeof window.toolManager?.registerTool === 'function') {
    if (!description || !inputSchema || !outputSchema) {
      throw new TypeError(
        `Tool "${tool.name}" needs description, inputSchema and outputSchema ` +
        'to be exposed to the browser agent.');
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

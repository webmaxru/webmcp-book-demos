// Read the page's own tools, specified API first: ToolSource.tools on
// the specified API, document.modelContext.getTools() on the outgoing
// trial API. Tool fields are the same either way; annotations are
// enums on the specified API and booleans on the trial API.
export async function readTools() {
  let tools;
  if (typeof ToolSource === 'function') {
    const source = new ToolSource(window);
    if (!source.tools.length) {
      await new Promise((resolve) =>
        source.addEventListener('change', resolve, { once: true }));
    }
    tools = source.tools;
  } else {
    tools = await document.modelContext.getTools();
  }
  const readable = [];
  for (const tool of tools) {
    // `null` means the registering document is gone. `??` would replace
    // that null with `window`.
    const source = tool.source !== undefined ? tool.source : tool.window;
    if (source == null) continue;
    readable.push({
      name: tool.name,
      title: tool.title,
      description: tool.description,
      origin: tool.origin,
      inputSchema: tool.inputSchema ?? null,
      outputSchema: tool.outputSchema ?? null,
      annotations: tool.annotations ?? null,
      source,
    });
  }
  return readable;
}

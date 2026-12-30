// Runs in every matching frame, in the extension's isolated world.
// It shares the frame's DOM and origin, so it sees the frame's own tools.

// `null` means the registering document is gone. `??` would replace that
// null with `window`. Remove the fallback when Chrome 160 reaches Stable
// (5 January 2027).
function toolSource(tool) {
  return tool.source !== undefined ? tool.source : tool.window;
}

// Discovery, specified API first. The trial API in Chrome and Edge
// discovers with document.modelContext.getTools() instead.
async function discoverOwnTools() {
  if (typeof ToolSource === 'function') {
    return new ToolSource(window).tools;
  }
  return document.modelContext.getTools();
}

function executeDiscovered(tool, args) {
  if (window.toolManager?.registerTool && typeof tool.execute === 'function') {
    return tool.execute(args);
  }
  // Trial API: resolves to a JSON string.
  return document.modelContext.executeTool(tool, args)
    .then((text) => { try { return JSON.parse(text); } catch { return text; } });
}

async function report() {
  if (!('toolManager' in window) && !('modelContext' in document)) return;
  try {
    const tools = await discoverOwnTools();
    chrome.runtime.sendMessage({
      type: 'tools',
      origin: location.origin,
      tools: tools
        .filter((t) => toolSource(t) === window)
        .map((t) => ({
          name: t.name,
          description: t.description,
          inputSchema: t.inputSchema ?? null,
          annotations: t.annotations ?? null,
        })),
    });
  } catch (err) {
    chrome.runtime.sendMessage({ type: 'tools', origin: location.origin, error: err.name });
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type !== 'execute') return;
  (async () => {
    const tools = await discoverOwnTools();
    const tool = tools.find((t) => t.name === msg.name && toolSource(t) === window);
    if (!tool) return reply({ error: 'NotFound' });
    try {
      const result = await executeDiscovered(tool, msg.args);
      reply({ result });
    } catch (err) {
      reply({ error: err.name });
    }
  })();
  return true;   // we will reply asynchronously
});

if (typeof ToolSource === 'function') {
  new ToolSource(window).addEventListener('change', report);
} else {
  document.modelContext?.addEventListener('toolchange', report);
}
report();

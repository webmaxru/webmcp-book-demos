// dev/tool-manager-mock.js: a tiny stand-in for the spec-text WebMCP shape,
// for tests only. NOT part of the app. index.html never loads it. The test
// harness injects it before any page script runs, so dual-shape helpers
// exercise their spec path against it. It sits beside the flat-shape mock
// in dev/model-context-mock.js; inject one or the other, never both.
//
// It follows spec text through PR #429 (22 December 2026) closely enough
// to test against:
//   window.toolManager.registerTool(tool, { signal, exposedTo = [] })
//                                   name and execute required;
//                                   naturalLanguageProperties optional as a
//                                   whole (without it the tool is generic:
//                                   discoverable, not agent-exposed), but
//                                   description, inputSchema and
//                                   outputSchema are required inside it;
//                                   duplicate names and AbortSignal
//                                   unregistration as in the flat shape;
//                                   resolves to undefined
//   window.toolManager.waitForToolsUntil(promise)   records the promise
//   toolactivated / toolcancel      events on window.toolManager
//   document.modelContext.getTools()                discovery only, plus
//                                   ontoolchange; no registerTool,
//                                   executeTool or waitForToolsUntil here
//   tool.execute(input, { signal }) on a discovered tool: input goes
//                                   through JSON; resolves to a JSON string
//                                   (Promise<DOMString> in current spec text)
// It is a mock, not a polyfill: no permissions policy, no frames, and
// exposedTo is recorded, not enforced.
(() => {
  if ('toolManager' in window) return;   // a real implementation wins

  const NAME = /^[A-Za-z0-9_.\-]{1,128}$/;
  const tools = new Map();               // name -> { tool, options }
  const calls = [];                      // a log for tests: { name, input, result | error }
  const waits = [];                      // promises passed to waitForToolsUntil()

  class ModelContextMock extends EventTarget {
    async getTools() {
      return [...tools.values()].map(({ tool }) => discoveredTool(tool));
    }
  }
  const modelContext = new ModelContextMock();

  function discoveredTool(tool) {
    const nlp = tool.naturalLanguageProperties;
    return {
      name: tool.name,
      title: nlp?.title ?? '',
      description: nlp?.description ?? '',
      inputSchema: nlp?.inputSchema ?? null,
      outputSchema: nlp?.outputSchema ?? null,
      annotations: nlp?.annotations ?? null,
      origin: location.origin,
      source: window,
      async execute(input = {}, options = {}) {
        let inputObject;
        try { inputObject = JSON.parse(JSON.stringify(input ?? {})); } catch { inputObject = null; }
        if (inputObject === null || typeof inputObject !== 'object' || Array.isArray(inputObject)) {
          throw new DOMException('Invalid input', 'DataError');
        }
        if (options.signal?.aborted) throw options.signal.reason;
        if (!tools.has(tool.name)) {
          throw new DOMException(`No tool named "${tool.name}"`, 'NotFoundError');
        }
        toolManager.dispatchEvent(Object.assign(new Event('toolactivated'), { toolName: tool.name }));
        const controller = new AbortController();
        const callerAborted = new Promise((_, reject) => options.signal?.addEventListener('abort', () => {
          controller.abort(options.signal.reason);
          reject(options.signal.reason);
        }, { once: true }));
        callerAborted.catch(() => {});
        let value;
        try {
          value = await Promise.race([tool.execute(inputObject, { signal: controller.signal }), callerAborted]);
        } catch (err) {
          if (options.signal?.aborted) throw options.signal.reason;
          calls.push({ name: tool.name, input: inputObject, error: String(err && err.name) });
          throw new DOMException('Tool rejected', 'OperationError');
        }
        let json;
        try { json = JSON.stringify(value); } catch { json = undefined; }
        if (json === undefined) {
          calls.push({ name: tool.name, input: inputObject, error: 'unserializable result' });
          throw new DOMException('Unserializable result', 'OperationError');
        }
        calls.push({ name: tool.name, input: inputObject, result: json });
        return json;
      },
    };
  }

  class ToolManagerMock extends EventTarget {
    async registerTool(tool, options = {}) {
      const { signal, exposedTo = [] } = options;
      if (signal?.aborted) throw signal.reason;
      if (!tool || typeof tool.name !== 'string' || typeof tool.execute !== 'function') {
        throw new TypeError('registerTool: name and execute are required');
      }
      const nlp = tool.naturalLanguageProperties;
      if (nlp !== undefined
          && (typeof nlp.description !== 'string' || !nlp.inputSchema || !nlp.outputSchema)) {
        throw new TypeError(
          'registerTool: naturalLanguageProperties needs description, inputSchema and outputSchema');
      }
      if (!NAME.test(tool.name)) throw new DOMException(`Invalid tool name "${tool.name}"`, 'InvalidStateError');
      if (nlp?.description === '') throw new DOMException('Empty description', 'InvalidStateError');
      if (tools.has(tool.name)) throw new DOMException(`Duplicate tool name "${tool.name}"`, 'InvalidStateError');
      tools.set(tool.name, { tool, options: { signal, exposedTo } });
      modelContext.dispatchEvent(new Event('toolchange'));
      signal?.addEventListener('abort', () => {
        if (tools.get(tool.name)?.tool === tool) {
          tools.delete(tool.name);
          modelContext.dispatchEvent(new Event('toolchange'));
        }
      }, { once: true });
      return undefined;
    }

    waitForToolsUntil(promise) {
      waits.push(promise);
    }
  }
  const toolManager = new ToolManagerMock();

  Object.defineProperty(window, 'toolManager', { configurable: true, value: toolManager });
  Object.defineProperty(Document.prototype, 'modelContext', { configurable: true, get: () => modelContext });
  window.__toolManagerMock = { calls, tools, waits };
})();

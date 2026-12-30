// dev/tool-manager-mock.js: a tiny stand-in for the *specified* WebMCP
// API, for tests only. NOT part of the app. index.html never loads it.
// The test harness injects it before any page script runs, so the
// registerAgentTool() transition helper exercises its specified path
// against it. It sits beside the outgoing-trial mock in
// dev/model-context-mock.js; inject one or the other, never both.
//
// It follows the spec draft through PR #445 (29 December 2026) closely
// enough to test against — this pin supersedes PR #429:
//   window.toolManager.registerTool(tool)   ONE argument; name and
//                                   execute required; signal,
//                                   exposedToOrigins = [] and
//                                   composedUnderAncestorOrigins = []
//                                   live inside the tool;
//                                   naturalLanguageProperties optional
//                                   as a whole (without it the tool is
//                                   generic: discoverable, not
//                                   agent-exposed), but description,
//                                   inputSchema and outputSchema are
//                                   required inside it; annotations are
//                                   enums (effectHint / outputTrustHint
//                                   / audienceHint); duplicate names and
//                                   AbortSignal unregistration apply;
//                                   resolves to undefined
//   window.toolManager.waitForToolsUntil(promise)   records the promise
//   new ToolSource(window, { fromOrigins, signal })
//                                   .tools starts empty, is populated
//                                   asynchronously with a 'change'
//                                   event; aborting signal empties it
//                                   with a last 'change'
//   tool.execute(input?, { signal }) on a discovered tool:
//                                   natural-language tools go through
//                                   JSON and resolve to the JSON *value*
//                                   (undefined becomes null); generic
//                                   tools structured-clone in and out
// There is deliberately NO document.modelContext, no getTools() /
// executeTool(), and no toolchange/toolactivated/toolcancel here: the
// specified API removed them. It is a mock, not a polyfill: no
// permissions policy ('tool-composition' in the spec), no frames, and
// exposedToOrigins/fromOrigins are recorded, not enforced.
(() => {
  if ('toolManager' in window) return;   // a real implementation wins

  const NAME = /^[A-Za-z0-9_.\-]{1,128}$/;
  const EFFECTS = ['unknown', 'none', 'modifies', 'consequential'];
  const TRUSTS = ['unknown', 'trusted', 'untrusted'];
  const AUDIENCES = ['unknown', 'user', 'developer'];
  const tools = new Map();               // name -> tool (ToolManagerTool)
  const calls = [];                      // a log for tests: { name, input, result | error }
  const waits = [];                      // promises passed to waitForToolsUntil()
  const sources = new Set();             // live ToolSource mocks
  const registrations = [];              // { name, argc } per registerTool call

  function discoveredTool(tool) {
    const nlp = tool.naturalLanguageProperties;
    return {
      name: tool.name,
      title: nlp?.title ?? '',
      description: nlp?.description ?? '',
      inputSchema: nlp?.inputSchema ?? null,
      outputSchema: nlp?.outputSchema ?? null,
      annotations: nlp?.annotations
        ? {
            effectHint: nlp.annotations.effectHint ?? 'unknown',
            outputTrustHint: nlp.annotations.outputTrustHint ?? 'unknown',
            audienceHint: nlp.annotations.audienceHint ?? 'unknown',
          }
        : null,
      origin: location.origin,
      source: window,
      async execute(input = {}, options = {}) {
        let inputObject;
        if (nlp) {
          try { inputObject = JSON.parse(JSON.stringify(input ?? {})); } catch { inputObject = null; }
          if (inputObject === null || typeof inputObject !== 'object' || Array.isArray(inputObject)) {
            throw new DOMException('Invalid input', 'DataError');
          }
        } else {
          inputObject = structuredClone(input ?? {});
        }
        if (options.signal?.aborted) throw options.signal.reason;
        if (!tools.has(tool.name)) {
          throw new DOMException(`No tool named "${tool.name}"`, 'NotFoundError');
        }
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
        if (!nlp) {
          let cloned;
          try { cloned = structuredClone(value); } catch {
            calls.push({ name: tool.name, input: inputObject, error: 'uncloneable result' });
            throw new DOMException('Uncloneable result', 'OperationError');
          }
          calls.push({ name: tool.name, input: inputObject, result: cloned });
          return cloned;
        }
        // JSON value, not a JSON string; undefined resolves to null.
        let json;
        try { json = JSON.stringify(value === undefined ? null : value); } catch { json = undefined; }
        if (json === undefined) {
          calls.push({ name: tool.name, input: inputObject, error: 'unserializable result' });
          throw new DOMException('Unserializable result', 'OperationError');
        }
        const result = JSON.parse(json);
        calls.push({ name: tool.name, input: inputObject, result });
        return result;
      },
    };
  }

  function notifySources() {
    for (const source of sources) source._refresh();
  }

  class ToolSourceMock extends EventTarget {
    constructor(source, options = {}) {
      super();
      this.source = source;
      this.tools = Object.freeze([]);
      this.onchange = null;
      this._fromOrigins = options.fromOrigins ?? [];
      this._observing = !options.signal?.aborted;
      if (this._observing) {
        sources.add(this);
        options.signal?.addEventListener('abort', () => {
          this._observing = false;
          sources.delete(this);
          if (this.tools.length) {
            this.tools = Object.freeze([]);
            this._fireChange();
          }
        }, { once: true });
        // Never populated synchronously, even if tools already exist.
        queueMicrotask(() => this._refresh());
      }
    }
    _fireChange() {
      this.dispatchEvent(new Event('change'));
      this.onchange?.(new Event('change'));
    }
    _refresh() {
      if (!this._observing) return;
      const next = [...tools.values()]
        .map(discoveredTool)
        .sort((a, b) => (a.name < b.name ? -1 : 1));
      const same = next.length === this.tools.length
        && next.every((t, i) => t.name === this.tools[i].name);
      if (same && this.tools.length) return;
      if (!next.length && !this.tools.length) return;   // no initial empty change
      this.tools = Object.freeze(next);
      this._fireChange();
    }
  }

  class ToolManagerMock {
    async registerTool(tool) {
      registrations.push({ name: tool?.name, argc: arguments.length });
      const { signal, exposedToOrigins = [], composedUnderAncestorOrigins = [] } = tool ?? {};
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
      const ann = nlp?.annotations;
      if (ann !== undefined && (
        (ann.effectHint !== undefined && !EFFECTS.includes(ann.effectHint))
        || (ann.outputTrustHint !== undefined && !TRUSTS.includes(ann.outputTrustHint))
        || (ann.audienceHint !== undefined && !AUDIENCES.includes(ann.audienceHint))
        || 'readOnlyHint' in ann || 'untrustedContentHint' in ann
        || 'consequentialHint' in ann || 'debugging' in ann)) {
        throw new TypeError('registerTool: annotations are enums in the specified API');
      }
      if (!Array.isArray(exposedToOrigins) || !Array.isArray(composedUnderAncestorOrigins)) {
        throw new TypeError('registerTool: exposedToOrigins/composedUnderAncestorOrigins are arrays');
      }
      if (!NAME.test(tool.name)) throw new DOMException(`Invalid tool name "${tool.name}"`, 'InvalidStateError');
      if (nlp?.description === '') throw new DOMException('Empty description', 'InvalidStateError');
      if (tools.has(tool.name)) throw new DOMException(`Duplicate tool name "${tool.name}"`, 'InvalidStateError');
      tools.set(tool.name, tool);
      notifySources();
      signal?.addEventListener('abort', () => {
        if (tools.get(tool.name) === tool) {
          tools.delete(tool.name);
          notifySources();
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
  Object.defineProperty(window, 'ToolSource', { configurable: true, value: ToolSourceMock });
  window.__toolManagerMock = { calls, tools, waits, registrations };
})();

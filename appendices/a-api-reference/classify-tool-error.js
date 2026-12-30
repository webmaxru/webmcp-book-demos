// Listing A.2: classify an execution rejection (specified
// tool.execute(), or trial executeTool()) in a way that works with both
// the draft's exception names (since 8 October 2026) and Chromium 156's.
export function classifyToolError(err) {
  const name = err && err.name;
  switch (name) {
    case 'AbortError':
      return { kind: 'cancelled', retry: false };   // caller's signal, or (draft) target unloaded
    case 'NotAllowedError':
      return { kind: 'blocked', retry: false };     // permissions policy says no ("tool-composition" specified, "tools" trial)
    case 'SecurityError':
      return { kind: 'bad-origin', retry: false };  // exposedToOrigins / fromOrigins not secure
    case 'NotFoundError':                           // draft: tool gone or not exposed
    case 'InvalidStateError':                       // document inactive or other tab
      return { kind: 'gone', retry: true };         // re-read ToolSource.tools (trial: getTools()), then retry
    case 'OperationError':                          // draft: the tool threw or rejected
    case 'UnknownError':                            // Chromium 156: all of the above
      return { kind: 'failed', retry: true };
    case 'TypeError':                               // non-object schema or input
      return { kind: 'bad-input', retry: false };  // fix the call, do not retry it
    default:
      return { kind: 'error', retry: false };
  }
}

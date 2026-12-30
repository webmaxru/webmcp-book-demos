// Listing A.2: classify an execution rejection (tool.execute() in the
// specified API, executeTool() in the trial API) in a way that works with both
// the draft's exception names (since 8 October 2026) and Chromium 156's.
export function classifyToolError(err) {
  const name = err && err.name;
  switch (name) {
    case 'AbortError':
      return { kind: 'cancelled', retry: false };   // caller's signal, or (draft) target unloaded
    case 'NotAllowedError':
      return { kind: 'blocked', retry: false };     // Permissions Policy says no
    case 'SecurityError':
      return { kind: 'bad-origin', retry: false };  // exposure / fromOrigins not secure
    case 'NotFoundError':                           // draft: tool gone or not exposed
    case 'InvalidStateError':                       // document inactive or other tab
      return { kind: 'gone', retry: true };         // re-discover, then retry
    case 'OperationError':                          // draft: the tool threw or rejected
    case 'UnknownError':                            // Chromium 156: all of the above
      return { kind: 'failed', retry: true };
    case 'TypeError':                               // non-object schema or input
      return { kind: 'bad-input', retry: false };  // fix the call, do not retry it
    default:
      return { kind: 'error', retry: false };
  }
}

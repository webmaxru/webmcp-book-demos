import { registerAgentTool, waitForToolsUntil } from './agent-tools.js';

// Pass a promise that is still pending. Promise.all() would reject on the
// first failure and end the wait while other registerTool() calls are running.
export function registerToolsWhenReady(tools, signal) {
  const batch = new AbortController();
  const batchSignal = signal ? AbortSignal.any([signal, batch.signal]) : batch.signal;
  const toolsUpdated = (async () => {
    const results = await Promise.allSettled(tools.map((tool) =>
      registerAgentTool(tool, { signal: batchSignal })
    ));
    if (results.some((result) => result.status === 'rejected' || result.value === false)) {
      batch.abort();
    }
    return results;
  })();
  // A synchronous InvalidStateError or NotAllowedError must not skip the return.
  try {
    waitForToolsUntil(toolsUpdated);
  } catch (err) {
    if (err?.name !== 'InvalidStateError' && err?.name !== 'NotAllowedError') throw err;
  }
  return toolsUpdated;
}

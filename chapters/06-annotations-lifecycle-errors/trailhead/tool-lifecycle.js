import { activityLog, agentBanner } from './ui.js';

// Page-wide observers. They see every tool on this document, including ones
// registered by other modules, but only two moments of each call.
//
// Trial API only: the specified API (spec draft through PR #445) removed
// toolactivated/toolcancel — there is no lifecycle event to listen to,
// and window.toolManager is not an EventTarget. On the specified
// surface this attaches nothing and returns false; wrap execute (see
// tracked() below) for start/finish observation that survives the
// transition. Discovery change is ToolSource's 'change' event.
export function watchToolLifecycle({ signal }) {
  const target = typeof window.toolManager?.registerTool === 'function'
    ? null
    : document.modelContext;
  if (!target?.addEventListener) return false;
  target.addEventListener('toolactivated', (e) => {                   // ①
    activityLog.add(`▶ ${e.toolName}`);
  }, { signal });
  target.addEventListener('toolcancel', (e) => {                      // ②
    activityLog.add(`■ ${e.toolName} cancelled`);
  }, { signal });
  return true;
}

// There is no "tool finished" event, so a tool that wants the page to show
// "agent working…" until it settles wraps its own execute callback.
export function tracked(name, execute) {                               // ③
  return async (input, options) => {
    agentBanner.start(name);
    try {
      return await execute(input, options);
    } finally {
      agentBanner.end(name);           // runs on success, failure and cancellation
    }
  };
}

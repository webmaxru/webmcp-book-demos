import { useEffect, useState } from 'react';

// Shows the person what the agent just did, using the toolactivated and toolcancel events.
export function AgentActivity() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    // toolactivated/toolcancel: document.modelContext in Chrome's trial,
    // window.toolManager in the December draft. Listen on both homes.
    const targets = [(window as { toolManager?: EventTarget }).toolManager, document.modelContext]
      .filter((t): t is EventTarget => !!t);
    if (targets.length === 0) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (text: string) => {
      setMessage(text);
      clearTimeout(timer);
      timer = setTimeout(() => setMessage(null), 4000);
    };
    const onActivated = (e: WebMCP.ToolActivatedEvent) => show(`Agent is using ${e.toolName}`);
    const onCancel = (e: WebMCP.ToolCancelEvent) => show(`Agent cancelled ${e.toolName}`);
    for (const target of targets) {
      target.addEventListener('toolactivated', onActivated as EventListener);
      target.addEventListener('toolcancel', onCancel as EventListener);
    }
    return () => {
      clearTimeout(timer);
      for (const target of targets) {
        target.removeEventListener('toolactivated', onActivated as EventListener);
        target.removeEventListener('toolcancel', onCancel as EventListener);
      }
    };
  }, []);

  return message ? <p className="agent-activity" role="status">{message}</p> : null;
}

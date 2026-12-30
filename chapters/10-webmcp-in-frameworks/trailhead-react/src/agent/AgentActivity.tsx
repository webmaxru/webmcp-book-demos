import { useEffect, useState } from 'react';

// Shows the person what the agent just did. The specified API has no
// lifecycle events, so tools report through this tiny bus from inside
// their execute wrappers (Chapter 6). The trial API's toolactivated
// and toolcancel events can feed the same bus during the transition.
const listeners = new Set<(message: string) => void>();
export function reportAgentActivity(message: string) {
  for (const listener of listeners) listener(message);
}

export function AgentActivity() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (text: string) => {
      setMessage(text);
      clearTimeout(timer);
      timer = setTimeout(() => setMessage(null), 4000);
    };
    listeners.add(show);
    // During the transition the trial API's events feed the same bus.
    const mc = (document as any).modelContext;
    const onActivated = (e: any) => show(`Agent is using ${e.toolName}`);
    const onCancel = (e: any) => show(`Agent cancelled ${e.toolName}`);
    mc?.addEventListener?.('toolactivated', onActivated);
    mc?.addEventListener?.('toolcancel', onCancel);
    return () => {
      clearTimeout(timer);
      listeners.delete(show);
      mc?.removeEventListener?.('toolactivated', onActivated);
      mc?.removeEventListener?.('toolcancel', onCancel);
    };
  }, []);

  return message ? <p className="agent-activity" role="status">{message}</p> : null;
}

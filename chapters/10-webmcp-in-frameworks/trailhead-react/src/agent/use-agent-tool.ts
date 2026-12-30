import { useEffect, useLayoutEffect, useRef } from 'react';
import { hasWebMCP, registerAgentTool } from './agent-tools';

// The specified tool form (Chapter 5). The helper adapts it to the
// trial API in Chrome and Edge today.
export interface AgentTool {
  name: string;
  naturalLanguageProperties: {
    title?: string;
    description: string;
    inputSchema: object;
    outputSchema: object;
    annotations?: { effectHint?: string; outputTrustHint?: string; audienceHint?: string };
  };
  execute: (input: Record<string, unknown>, options: { signal: AbortSignal }) => unknown;
}
// What a WebMCP hook has to do, in about thirty lines.
export function useAgentTool(tool: AgentTool, enabled = true): void {
  // ① Keep the latest render's tool, so calls see current props and state.
  const latest = useRef(tool);
  useLayoutEffect(() => { latest.current = tool; });

  // ② Re-register only when what the agent reads changes.
  const metadata = JSON.stringify([tool.name, tool.naturalLanguageProperties]);

  useEffect(() => {
    if (!enabled || !hasWebMCP()) return;  // ③ progressive enhancement
    const { name, naturalLanguageProperties } = latest.current;
    const execute = (input: unknown, options: { signal: AbortSignal }) =>
      latest.current.execute(input as Record<string, unknown>, options);
    const controller = new AbortController();
    // registerAgentTool is Listing 5.3's helper: specified API first,
    // trial API in Chrome and Edge today.
    const registration = registerAgentTool(
      { name, naturalLanguageProperties, execute },
      { signal: controller.signal });
    registration
      .catch((error: unknown) => {
        if (!controller.signal.aborted) console.warn(`registerTool("${name}") failed`, error);
      });
    return () => controller.abort();                // ④ unmount or change: unregister
  }, [metadata, enabled]);
}

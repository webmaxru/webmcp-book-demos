import { useEffect, useLayoutEffect, useRef } from 'react';

export interface AgentTool {
  name: string;
  title?: string;
  description: string;
  inputSchema: object;
  outputSchema: object;
  annotations?: WebMCP.ToolAnnotations;
  execute: (input: Record<string, unknown>, options: { signal: AbortSignal }) => unknown;
}

// The December draft's registration home. Chrome's trial has no toolManager.
interface ToolManagerLike {
  registerTool(tool: object, options?: object): Promise<undefined>;
}

// What a WebMCP hook has to do, in about thirty lines.
export function useAgentTool(tool: AgentTool, enabled = true): void {
  // ① Keep the latest render's tool, so calls see current props and state.
  const latest = useRef(tool);
  useLayoutEffect(() => { latest.current = tool; });

  // ② Re-register only when what the agent reads changes.
  const metadata = JSON.stringify(
    [tool.name, tool.title, tool.description, tool.inputSchema, tool.outputSchema, tool.annotations]);

  useEffect(() => {
    const toolManager = (window as { toolManager?: ToolManagerLike }).toolManager;
    const modelContext = document.modelContext;
    if (!enabled || (!toolManager && !modelContext)) return;  // ③ progressive enhancement
    const { name, title, description, inputSchema, outputSchema, annotations } = latest.current;
    const execute = (input: unknown, options: { signal: AbortSignal }) =>
      latest.current.execute(input as Record<string, unknown>, options);
    const controller = new AbortController();
    // Dual shape: regroup for toolManager, stay flat for Chrome's trial.
    const registration = toolManager
      ? toolManager.registerTool(
          { name, execute,
            naturalLanguageProperties: { title, description, inputSchema, outputSchema, annotations } },
          { signal: controller.signal })
      : modelContext!.registerTool(
          { name, title, description, inputSchema, outputSchema, annotations, execute },
          { signal: controller.signal });
    registration
      .catch((error: unknown) => {
        if (!controller.signal.aborted) console.warn(`registerTool("${name}") failed`, error);
      });
    return () => controller.abort();                // ④ unmount or change: unregister
  }, [metadata, enabled]);
}

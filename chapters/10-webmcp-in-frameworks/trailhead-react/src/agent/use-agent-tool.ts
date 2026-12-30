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

// The specified registration home (spec draft through PR #445):
// registerTool(tool) takes ONE argument, signal inside the tool.
// The outgoing Chrome/Edge trial API has no toolManager.
interface ToolManagerLike {
  registerTool(tool: object): Promise<undefined>;
}

function specifiedAnnotations(annotations: Record<string, unknown> | undefined) {
  if (!annotations) return undefined;
  const out: Record<string, string> = {};
  if (annotations.effectHint !== undefined) out.effectHint = String(annotations.effectHint);
  else if (annotations.consequentialHint) out.effectHint = 'consequential';
  else if (annotations.readOnlyHint) out.effectHint = 'none';
  if (annotations.outputTrustHint !== undefined) out.outputTrustHint = String(annotations.outputTrustHint);
  else if (annotations.untrustedContentHint) out.outputTrustHint = 'untrusted';
  if (annotations.audienceHint !== undefined) out.audienceHint = String(annotations.audienceHint);
  else if (annotations.debugging) out.audienceHint = 'developer';
  return Object.keys(out).length ? out : undefined;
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
    // Specified first: regroup, enum annotations, signal inside the
    // tool, one argument. Trial fallback: flat tool + options.
    const specified = specifiedAnnotations(
      annotations as Record<string, unknown> | undefined);
    const registration = toolManager
      ? toolManager.registerTool(
          { name, execute, signal: controller.signal,
            naturalLanguageProperties: { title, description, inputSchema, outputSchema,
              ...(specified === undefined ? {} : { annotations: specified }) } })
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

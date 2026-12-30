import { cart } from './store.js';
import { registerAgentTool } from './agent-tools.js';

// Call this only in development builds, e.g. behind import.meta.env.DEV in Vite.
export async function registerDebugTools(signal) {
  await registerAgentTool({
    name: 'debug_dump_cart_state',
    naturalLanguageProperties: {
    title: 'Dump cart state (developers)',
    description:
      'Developer tool. Returns the raw cart store with internal line IDs and ' +
      'timestamps, for debugging Trailhead. Not useful for shopping tasks.',
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object', properties: { raw: { type: 'object' } }, required: ['raw'] },
    annotations: { effectHint: 'none', audienceHint: 'developer' },
    },
    execute: () => ({ raw: cart.debugState() })
  }, { signal });
}

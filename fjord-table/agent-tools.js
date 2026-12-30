// Listing 5.3 (Chapter 5): a defensive registration helper.
// Specified-first transition helper (see dual-shape.js for the spec pin
// through PR #445); the book listing must sync byte-identically with
// this file and dual-shape.js.
// agent-tools.js, loaded with <script type="module">
import { registerAgentTool as registerAgentToolRaw, webmcpSurface } from './dual-shape.js';

export const webmcpAvailable = webmcpSurface() !== null;

if (!webmcpAvailable && !window.isSecureContext) {
  console.info('WebMCP needs a secure context (HTTPS or localhost).');
}

// Registers one tool. Resolves to true if it was registered, false otherwise.
export async function registerAgentTool(tool, options = {}) {
  if (!webmcpAvailable) return false;
  try {
    await registerAgentToolRaw(tool, options);
    return true;
  } catch (err) {
    // A missing description/inputSchema/outputSchema is a programming
    // error (Listing 5.3 policy). It throws. It is not a platform failure.
    if (err instanceof TypeError && /needs description/.test(err.message)) throw err;
    // The view closed (signal aborted) before registration finished: not an error.
    if (options.signal?.aborted) return false;
    // NotAllowedError   – the permissions policy blocks this frame
    //                     ("tool-composition" specified; "tools" trial)
    // InvalidStateError – duplicate or malformed name, empty description,
    //                     or a document that is no longer fully active
    // TypeError         – a required member is missing, the schema can't
    //                     be serialized to JSON, or it serializes to a
    //                     non-object (arrays excepted; specified API)
    // SecurityError     – an exposedToOrigins entry isn't a secure origin (Chapter 7)
    console.warn(`WebMCP: "${tool.name}" was not registered`, err.name, err.message);
    return false;
  }
}

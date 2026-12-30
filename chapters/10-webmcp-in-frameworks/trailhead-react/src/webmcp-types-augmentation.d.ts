// webmcp-types 0.1.10 predates flat outputSchema (Chrome 159) and the
// Specified API (through PR #445). Listing 10.1 registers outputSchema on the
// flat home, so merge it into the package's tool dictionary here rather
// than casting in the listing. Remove when webmcp-types carries it.
declare global {
  namespace WebMCP {
    interface ModelContextTool {
      outputSchema?: object;
    }
  }
}

export {};

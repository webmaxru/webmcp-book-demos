// Listing 4.2 (Chapter 4): an in-page agent finds search_availability and calls it.
// Paste the lines below into the DevTools console on the running demo (top-level await works there),
// or load this file as a module. tests/run-tests.mjs runs the same lines against the mock and Chromium.
//
// Specified API first: discover with ToolSource, run tool.execute(),
// which resolves to the JSON *value*. Outgoing trial API fallback:
// document.modelContext.getTools() + executeTool(), which resolves to
// a JSON *string*. Either way, `result` below is the value.
async function discoverOwnTools() {
  if (typeof ToolSource === 'function') {
    const source = new ToolSource(window);
    if (!source.tools.length) {
      await new Promise((resolve) => source.addEventListener('change', resolve, { once: true }));
    }
    return source.tools;
  }
  return document.modelContext.getTools();
}

const tools  = await discoverOwnTools();
const search = tools.find((t) => t.name === 'search_availability');

const input = { date: '2026-11-20', time: '19:00', partySize: 4 };
const raw = typeof ToolSource === 'function' || typeof document.modelContext?.executeTool !== 'function'
  ? await search.execute(input)
  : await document.modelContext.executeTool(search, input);
const result = typeof raw === 'string' ? JSON.parse(raw) : raw;
console.log(result.slots);   // e.g. ["18:30", "19:00", "20:15"]

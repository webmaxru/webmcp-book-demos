# Appendix E: from RegisteredTool to Tool

> **WebMCP status: one specification, still evolving — specified API
> first, outgoing trial API as fallback.** The specified API (spec draft
> through PR #445, 29 December 2026, superseding the earlier pin through
> PR #429) is `window.toolManager.registerTool(tool)` (one argument;
> `signal`/`exposedToOrigins` inside the tool), discovery with
> `new ToolSource(windowProxy, { fromOrigins, signal })` (`.tools`,
> `'change'` event), and `tool.execute()` resolving to the JSON *value*.
> Agent fields nest under `naturalLanguageProperties` (optional as a
> whole; `description`/`inputSchema`/`outputSchema` required inside it)
> and annotations are enums (`effectHint`/`outputTrustHint`/
> `audienceHint`). There is no `document.modelContext`, `getTools()`,
> or `toolchange`/`toolactivated`/`toolcancel` in the specified API;
> the permissions policy is `tool-composition`. Chrome has filed an
> Intent to Ship this API in Chrome 162 (approval pending at the pin
> date — a plan, not a promise). Today's Chrome/Edge origin trials
> expose the outgoing API (`document.modelContext`, flat tools, boolean
> annotations, `executeTool()` resolving to a JSON string; old-API
> trial extended, removal planned in Chrome 166). The
> `registerAgentTool()` transition helper prefers the specified API
> and converts for the trial fallback. Dated results below are
> historical unless they say otherwise.
> Listing E.1 (`read-tool.js`) reads `Tool` fields, discovering via
> `ToolSource` on the specified API and `getTools()` on the trial API;
> execution afterwards feature-detects `tool.execute()` versus
> `executeTool()`. Results below are historical Chromium 156 / shim results.


Companion folder for Appendix E of *Tools, Not Clicks*. Listing E.1 is `read-tool.js`, byte-identical to the book.

| File | In the book |
|---|---|
| `read-tool.js` | Listing E.1 — copy `Tool` fields. A `null` `source` means the registering document is gone and the tool is omitted |
| `tests/run-tests.mjs` | Not printed. Checks the listing on Chromium 156 and against a Chrome 160-shaped shim |

Appendix F's listing is an excerpt of unmerged pull request #375. It is not a file in this repository.

## Run the tests

```bash
npm install
npx playwright install chromium
npm test
```

Playwright is pinned to 1.64.1 so the browser is Chromium 156.0.8078.4, which still returns `RegisteredTool` dictionaries (`window`, absent schemas). The second check replaces `getTools()` with interface-like objects: `source` instead of `window`, `null` schemas, and no own enumerable fields. `JSON.stringify` of those objects is `"{}"` and object spread copies nothing. A tool whose `source` is `null` is left out. A tool with no `source` member still uses `window`.

Chromium 156 was the browser under test. Chrome 160.0.8173.0 was not launched.

# Appendix E: from RegisteredTool to Tool

> **December 2026 dual-shape status.**
> Chrome 159 stable / 160 early stable expose the flat `document.modelContext`
> shape; spec text through PR #429 (22 December 2026) moves registration and
> `waitForToolsUntil()` to `window.toolManager`, nests agent-visible fields
> under `naturalLanguageProperties` (optional as a whole; `description`,
> `inputSchema` and `outputSchema` required inside it), runs discovered tools
> as `tool.execute()` (`Promise<DOMString>`), and leaves `document.modelContext`
> with `getTools()` + `ontoolchange` only. No Chrome build shipping
> `toolManager` was verified here. Code in this folder was run on
> 23 December 2026 on Chromium 156 (flat shape and mocks; the spec shape
> only where a `toolManager` mock exists); dated results below are
> historical unless they say December 2026.
> Listing E.1 (`read-tool.js`) reads `Tool` fields and did not change in
> December; execution afterwards feature-detects `tool.execute()` versus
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

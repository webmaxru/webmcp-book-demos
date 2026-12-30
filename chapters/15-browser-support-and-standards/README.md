# Chapter 15: Browser Support and the Standards Road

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
> In this folder: `detectWebMCP()` reports `surface: 'specified' | 'trial'`
> (specified first), `toolSource` presence, and the permissions-policy
> name (`tool-composition` specified, `tools` trial). Snapshots below
> are historical.


Examples for Chapter 15 of *Tools, Not Clicks: Building Agent-Ready Websites with WebMCP*.

| File | Listing | What it is |
|---|---|---|
| `origin-trial-head.html` | 15.1 | Meta tags carrying a Chrome and an Edge origin-trial token (placeholders) |
| `origin-trial.headers.txt` | 15.1 (header form) | The same tokens as `Origin-Trial` response headers |
| `webmcp-support.js` | 15.2 | `detectWebMCP()` and `registerIfSupported()`: feature detection across WebMCP builds |
| `standards-watch.mjs` | 15.3 | Snapshots seven primary sources (spec, commits, chromestatus, Edge trial, Mozilla, WebKit, TAG) and reports changes |
| `snapshots/2026-11-02.json` | 15.4 | The watcher's real output on 2 November 2026 (second edition) |
| `snapshots/2026-10-15.json` | — | The watcher's output on 15 October 2026 (first edition's Listing 15.4) |

Every listing in the chapter is byte-identical to its file here (apart from the final newline); `tests/check-listings.test.js` checks this when `CHAPTER_MD` points at the chapter Markdown.

## Run

```bash
npm install
npx playwright install chromium
npm test                 # all tests
npm run watch            # live standards snapshot -> snapshots/last.json (exit code 2 when something changed)
```

## Tests (all passed on 14 October 2026 and again on 2 November 2026, Node 22, Playwright 1.64.1, Chromium 156.0.8078.4)

- `tests/webmcp-support.test.js` (Playwright, real Chromium, local HTTP server on localhost):
  - with `--enable-features=WebMCPTesting`: `registerTool`, `getTools` and `executeTool` detected (Chromium 156 has no `waitForToolsUntil`, and `waitForToolsUntil?.()` does not throw), all three events, `policyAllows: true`, and the Trailhead `search_products` tool registers and appears in `getTools()`;
  - a Chrome 160-shaped shim: `detectWebMCP()` also lists `waitForToolsUntil`, and a call with a still-pending registration promise does not throw;
  - same flag plus `Permissions-Policy: tools=()`: API present, `policyAllows: false`, nothing registered (a direct `registerTool()` call is rejected with `NotAllowedError`: "Access to the feature \"tools\" is disallowed by permissions policy.");
  - without the flag: `document.modelContext` absent, `policyAllows: null`, page works, nothing registered;
  - a dev-only mock of a pre-May-2026 build (`navigator.modelContext`): reported as `legacyNavigator: true`, not used.
- `tests/standards-watch.test.js`: the parsers against fragments cut from the real pages fetched on 14 October 2026 (`tests/fixtures/`), including a removed TAG label that must not count as current.
- `tests/check-listings.test.js`: listings vs. files.

Result: 11 of 11 tests pass. `standards-watch.mjs` was also run live against all seven sources; its output is `snapshots/2026-10-15.json`.

Tech review, 15 October 2026: the tests were re-run from a fresh clone (11 of 11 pass, Node 22, Playwright 1.64.1, Chromium 156.0.8078.4) and the watcher was re-run live. The earlier snapshot, `snapshots/2026-10-14.json`, was replaced: it listed the TAG label "Progress: untriaged" as current, although that label was removed from the review on 24 June 2026 (GitHub issue events), and today's live run reports only the current labels.

The origin-trial tokens in Listing 15.1 are placeholders. A real token can't be tested here, because tokens are issued per registered origin.

Second edition, 2 November 2026: `npm test` re-run with `CHAPTER_MD` pointing at the rewritten chapter, 12 of 12 tests pass (Node 22, Playwright 1.64.1, Chromium 156.0.8078.4). The watcher was run live against all sources and its output is `snapshots/2026-11-02.json`, printed as Listing 15.4. No listing code changed: the WebMCP IDL is the same in the 27 October 2026 draft as in the 15 October one.

27 November 2026: Listing 15.2's method list includes `waitForToolsUntil`. `npm test` with `CHAPTER_MD` set is 14 of 14 on the same Playwright and Chromium 156. The method is absent there, `waitForToolsUntil?.()` does not throw, and a shim that adds `waitForToolsUntil(promise)` makes `detectWebMCP()` list it.

# webmcp-book-demos

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node.js 22.22+](https://img.shields.io/badge/node-%E2%89%A522.22-339933.svg)](#requirements)

Runnable code for every listing in the book *[Tools, Not Clicks: Building Agent-Ready Websites with WebMCP](https://webmcp.salnikov.no/)* by Maxim Salnikov.

The book is free to read online at **[webmcp.salnikov.no](https://webmcp.salnikov.no/)**, and its manuscript lives in [webmaxru/webmcp-book](https://github.com/webmaxru/webmcp-book). Each folder here belongs to one chapter or appendix. Every listing in the book is a file here, byte-identical to the printed code, and each folder has its own tests that run against Chromium's built-in WebMCP and against a Chrome trial-API `document.modelContext` mock. There are **20 self-contained npm projects** in this repository.

## Table of contents

- [Requirements](#requirements)
- [Quick start](#quick-start)
- [What's in each folder](#whats-in-each-folder)
- [Real Chromium or the mock](#real-chromium-or-the-mock)
- [Trying the demos in your own browser](#trying-the-demos-in-your-own-browser)
- [WebMCP status](#webmcp-status)
- [Issues and contributions](#issues-and-contributions)
- [License](#license)

## Requirements

- **Node.js 22.22 or later** (or 24.15+) and npm. The Angular folder needs this; the other folders run on Node.js 20 or later. Tested with Node.js 22.23 and npm 10.1.
- **Chromium 156** for the pinned test setup, the build that Playwright 1.64 installs (Chrome for Testing 156.0.8078.4). The tests start it themselves, with `--enable-features=WebMCPTesting` where they test the browser's own WebMCP. That is the historical probe baseline, not the current browser: as of December 2026 Chrome 159 is stable and Chrome 160 is in early stable (stable scheduled 5 January 2027), both exposing the outgoing trial API (`document.modelContext`).
- Git. No API keys are needed for the tests.

## Quick start

Each folder is a self-contained npm project; there is no root `package.json`. To run one, for example Fjord Table:

```bash
git clone https://github.com/webmaxru/webmcp-book-demos.git
cd webmcp-book-demos/fjord-table
npm install
npx playwright install chromium   # once per machine: downloads Playwright's Chromium 156
npm test                          # WebMCP from the mock
npm run test:chrome               # WebMCP from Chromium itself
```

Every folder has `npm test`. In `chapters/10-webmcp-in-frameworks/trailhead-react/`, build the app first: `npm run build && npm test`.

To run every folder's tests in one go from the repository root:

```bash
for d in $(find . -name package.json -not -path '*/node_modules/*' -exec dirname {} \; | sort); do
  (cd "$d" && npm install && npm run build --if-present && npm test) || echo "FAILED: $d"
done
```

On 15 October 2026 all 18 folders that existed then installed and passed from a fresh clone (Node.js 22.23, Playwright 1.64.1, Chromium 156.0.8078.4), with `npm test` and, where it exists, `npm run test:chrome`. The repository now has 20 projects. **The 23 December 2026 sync** verified all 20 projects on Chromium 156 (trial API and mocks; `test:chrome` and `typecheck` where they exist) with every path-labelled listing byte-identical to the book. The transition-helper update that followed re-pins the specified API through spec PR #445 (29 December 2026) and exercises it against the `toolManager`/`ToolSource` mock in `fjord-table/dev/`; see [WebMCP status](#webmcp-status).

## What's in each folder

The book follows three running projects: **Fjord Table**, a restaurant-booking site in Oslo; **Trailhead**, an outdoor-gear store; and **Supportly**, a helpdesk widget embedded across origins. Chapters 1 and 2 have no code.

| Folder | Chapter | What it is | Real Chromium in `npm test` |
|---|:---:|---|:---:|
| [`fjord-table/`](fjord-table/) | [4](https://webmcp.salnikov.no/04-enter-webmcp.html), [5](https://webmcp.salnikov.no/05-registering-tools.html) | Fjord Table, a restaurant-booking site in plain HTML and JS modules with the `search_availability` and `book_table` tools: specified-first feature detection (`dual-shape.js`), validation in code, a confirm step in the page's own UI, and registration scoped with `AbortController` | `npm run test:chrome` |
| [`chapters/03-mcp-in-practice/trailhead-mcp-server/`](chapters/03-mcp-in-practice/trailhead-mcp-server/) | [3](https://webmcp.salnikov.no/03-mcp-in-practice.html) | Trailhead's backend MCP server (Node.js and the official MCP TypeScript SDK v2) over stdio and Streamable HTTP | not needed |
| [`chapters/05-registering-tools/`](chapters/05-registering-tools/) | [5](https://webmcp.salnikov.no/05-registering-tools.html) | A Chromium probe for the chapter's Chromium 156 statements, plus Listing 5.7 (`wait-for-tools.js`). Listings 5.1 and 5.3–5.6 live in `fjord-table/` | ✓ |
| [`chapters/06-annotations-lifecycle-errors/`](chapters/06-annotations-lifecycle-errors/) | [6](https://webmcp.salnikov.no/06-annotations-lifecycle-errors.html) | Trailhead: annotations, the tool lifecycle, events and errors | ✓ |
| [`chapters/07-frames-origins-agents/`](chapters/07-frames-origins-agents/) | [7](https://webmcp.salnikov.no/07-frames-origins-agents.html) | The Supportly Helpdesk Widget: cross-origin frames, `allow="tools"` and page-embedded agents | ✓ |
| [`chapters/08-declarative-api/`](chapters/08-declarative-api/) | [8](https://webmcp.salnikov.no/08-declarative-api.html) | Fjord Table's forms as tools through HTML attributes (the declarative API) | ✓ |
| [`chapters/09-first-webmcp-app/`](chapters/09-first-webmcp-app/) | [9](https://webmcp.salnikov.no/09-first-webmcp-app.html) | Fjord Table end to end, as a progressive enhancement with an opt-in pinned polyfill and the Test Agent | ✓ |
| [`chapters/10-webmcp-in-frameworks/trailhead-react/`](chapters/10-webmcp-in-frameworks/trailhead-react/) | [10](https://webmcp.salnikov.no/10-webmcp-in-frameworks.html) | Trailhead in React 19, Vite and TypeScript, with tools registered through `usewebmcp` | `npm run test:chrome` |
| [`chapters/10-webmcp-in-frameworks/angular/`](chapters/10-webmcp-in-frameworks/angular/) | [10](https://webmcp.salnikov.no/10-webmcp-in-frameworks.html) | The chapter's Angular listings (Angular 22) | `npm run test:chrome` |
| [`chapters/10-webmcp-in-frameworks/`](chapters/10-webmcp-in-frameworks/) | [10](https://webmcp.salnikov.no/10-webmcp-in-frameworks.html) | Listing 10.12, `onRouteChange()`, which passes a route's registrations to `waitForToolsUntil?.()` on whichever surface the browser offers | ✓ |
| [`chapters/11-designing-tools/`](chapters/11-designing-tools/) | [11](https://webmcp.salnikov.no/11-designing-tools.html) | Trailhead's catalogue and cart tools and the Supportly widget's tools, redesigned from the model's side | ✓ |
| [`chapters/12-threat-models/`](chapters/12-threat-models/) | [12](https://webmcp.salnikov.no/12-threat-models.html) | Result shaping, input guards, a tool-surface audit and a demonstration of the `registerTool()` wrapper attack | ✓ |
| [`chapters/13-privacy-consent-human-in-the-loop/`](chapters/13-privacy-consent-human-in-the-loop/) | [13](https://webmcp.salnikov.no/13-privacy-consent-human-in-the-loop.html) | Trailhead's checkout, built so that an order never completes without a person | ✓ |
| [`chapters/14-testing-debugging-evals/`](chapters/14-testing-debugging-evals/) | [14](https://webmcp.salnikov.no/14-testing-debugging-evals.html) | Tool tests over CDP, instrumentation, the Test Agent in Fjord Table and an eval harness | ✓ |
| [`chapters/15-browser-support-and-standards/`](chapters/15-browser-support-and-standards/) | [15](https://webmcp.salnikov.no/15-browser-support-and-standards.html) | Origin-trial tokens, `detectWebMCP()` feature detection and a standards-watch script | ✓ |
| [`chapters/16-product-and-business-implications/`](chapters/16-product-and-business-implications/) | [16](https://webmcp.salnikov.no/16-product-and-business-implications.html) | Trailhead's tool catalog, a CI check for Chrome's character budgets, measurement and order attribution | `npm run test:chrome` |
| [`chapters/17-the-road-ahead/`](chapters/17-the-road-ahead/) | [17](https://webmcp.salnikov.no/17-the-road-ahead.html) | Trailhead's tools as plain data, one transition adapter (specified API first, trial fallback) and a support probe | `npm run test:chrome` |
| [`appendices/a-api-reference/`](appendices/a-api-reference/) | [App. A](https://webmcp.salnikov.no/appendix-a-api-reference.html) | The specified WebMCP IDL (through spec PR #445), a transition-helper copy, an error classifier and probes of Chromium's trial-API behaviour | ✓ |
| [`appendices/d-migration/`](appendices/d-migration/) | [App. D](https://webmcp.salnikov.no/appendix-d-migration.html) | Before and after: moving from `navigator.modelContext` and `provideContext()` through the outgoing trial API to the specified `window.toolManager` registration, via one transition helper | ✓ |
| [`appendices/e-tool-interface/`](appendices/e-tool-interface/) | [App. E](https://webmcp.salnikov.no/appendix-e-tool-interface.html) | Read a `Tool` on Chrome 160 and on earlier Chrome, and run it with `tool.execute()` or `executeTool()`. A `null` `source` is omitted | ✓ |

Each folder's README maps every file to its listing number and says exactly what its tests check.

## Real Chromium or the mock

The tests use Playwright to drive Chromium 156 in two ways:

- **Real Chromium:** the browser is started with `--enable-features=WebMCPTesting`, so `document.modelContext` is Chromium's own implementation. This is what tells you the code works in a shipping browser.
- **The mocks:** dev-only implementations injected into the page, one per surface. The **trial-API mock** (`document.modelContext`: flat registration, `getTools()`, `executeTool()` resolving to a JSON string) lets tests run in any Chromium. The **specified-API mock**, `fjord-table/dev/tool-manager-mock.js`, implements `window.toolManager.registerTool(tool)` (one argument), `ToolSource` discovery with `'change'` events, enum annotations, and `tool.execute()` resolving to the JSON value — and deliberately no `document.modelContext` at all. That is mock coverage of the specified API, not a Chrome build; the transition helper's specified path is tested against it.

In most folders `npm test` runs both. Where the table says `npm run test:chrome`, `npm test` uses the mock and `npm run test:chrome` uses real Chromium. Chapter 3's MCP server runs in Node.js and needs no browser.

## Trying the demos in your own browser

1. Use a current Chrome or Edge and turn on `chrome://flags/#enable-webmcp-testing`, then relaunch. That exposes the outgoing trial API (`document.modelContext`) that the demos fall back to. The specified API (`window.toolManager` + `ToolSource`) is implemented in Chromium behind flags and Chrome has filed an Intent to Ship it in Chrome 162 (approval pending at the pin date); the demos feature-detect it first and do not require it.
2. Serve a demo folder over `http://localhost` (for example `npx serve .` in `fjord-table/`). WebMCP only exists in secure contexts, and `file://` URLs won't load ES modules.
3. Inspect and call the page's tools in DevTools (Chapter 5) or with Chrome's [Model Context Tool Inspector](https://chromewebstore.google.com/detail/model-context-tool-inspec/gbpdfapgefenggkahomfgkhfehlcenpd) extension.

To use WebMCP on a real origin without flags, register for an origin trial and add the token to the page (Chapter 15 and [`chapters/15-browser-support-and-standards/`](chapters/15-browser-support-and-standards/) show how):

- **Chrome:** the [WebMCP origin trial](https://developer.chrome.com/origintrials/#/register_trial/4163014905550602241) started in Chrome 149. It originally ran through Chrome 156 and on 28 September 2026 was extended through Chrome 162. December 2026 reporting describes a further extension request (11 December 2026) to Chrome 166, with the new API planned to ship before 166, and a registration page read on 17 December 2026 as Chrome 149–166 ending 25 May 2027; those later dates were **not primary-verified** in this pass, so treat them as reported, not settled.
- **Microsoft Edge:** the [WebMCP origin trial](https://developer.microsoft.com/en-us/microsoft-edge/origin-trials/trials/0b76fe60-b266-458e-a285-04e375c0c31a) runs from Edge 150 and expires on 30 March 2027.

## WebMCP status

WebMCP is a [Draft Community Group Report](https://webmachinelearning.github.io/webmcp/) of the W3C Web Machine Learning Community Group ([repository](https://github.com/webmachinelearning/webmcp)). It is not a W3C standard and is not on the standards track, and the API changes between drafts and browser releases.

**One specification, still evolving. Specified API first; outgoing trial API as fallback.**

- **Specified API (where the spec is; spec draft through PR #445, 29 December 2026 — superseding the earlier pin through PR #429):** `window.toolManager.registerTool(tool)` takes **one argument** — `signal`, `exposedToOrigins` and `composedUnderAncestorOrigins` live inside the `ToolManagerTool` object — plus `window.toolManager.waitForToolsUntil(promise)`. Discovery is `new ToolSource(windowProxy, { fromOrigins, signal })`: `.tools` starts empty, is populated asynchronously, and fires `'change'`. A discovered tool runs as `tool.execute(inputObject?, options?)`, resolving to the JSON **value** for natural-language tools (undefined becomes null) and to a structured clone for generic tools. Agent-visible fields nest under `naturalLanguageProperties`: optional as a whole (without it a tool is generic — discoverable and executable by other documents, not exposed to the browser agent), but `description`, `inputSchema` and `outputSchema` are required inside it, and `title`/`annotations` nest there too. Annotations are **enums**, not booleans: `effectHint` (`unknown`/`none`/`modifies`/`consequential`), `outputTrustHint` (`unknown`/`trusted`/`untrusted`), `audienceHint` (`unknown`/`user`/`developer`). There is no `document.modelContext`, no `getTools()`/`executeTool()`, and no `toolchange`/`toolactivated`/`toolcancel` event; the permissions policy is `tool-composition` (`allow="tool-composition"`). Chrome filed an Intent to Ship this API in Chrome 162 on 23 December 2026 (approval pending at the pin date — a plan, not a promise), with the old API's origin trial extended and removal planned in Chrome 166.
- **Outgoing trial API (runnable today in Chrome and Edge origin trials):** flat tools on `document.modelContext`: `registerTool(tool, { signal, exposedTo })`, `getTools({ fromOrigins })`, `executeTool(tool, input, options)` resolving to a JSON **string**, `waitForToolsUntil(promise)` (Chrome 160), `toolchange`/`toolactivated`/`toolcancel` events, boolean annotations (`readOnlyHint`, `untrustedContentHint`, `consequentialHint`, `debugging`), and the `tools` permissions policy (`allow="tools"`). `outputSchema` is optional here. Developer documentation still teaches this surface; it lags the spec draft.
- **The declarative API** (`<form toolname …>`) is a Chrome-docs surface, absent from the specified API text. Keep an imperative twin.

The `registerAgentTool()` **transition helper** (`dual-shape.js` where a folder has one — filename kept for listing/import stability — embedded where the listing is the adapter) is the book's one registration policy: write the tool once, flat or specified; the helper prefers the specified API, converts boolean annotations to enums (and back for the trial fallback), puts `signal`/`exposedToOrigins` inside the tool, and throws if `description`, `inputSchema` or `outputSchema` is missing. No schema is synthesized. `createToolSource()` gives one discovery surface (`tools` + `'change'`) over both, and `executeDiscoveredTool()` always resolves to the tool's value. Listing files here must stay byte-identical to the book; when a listing changes here, the book carries the identical code in its next release.

Earlier syncs stand as history: the code followed the draft of 15 October 2026 and was re-tested on that date, with later listing syncs for `outputSchema`, the `Tool` interface, and `document.modelContext.waitForToolsUntil(promise)` from the 24 November 2026 draft (Chrome 160.0.8185.0), and the 23 December 2026 sync. Chromium 156 remains the pinned probe baseline. Folder README results are dated; treat them as historical unless they say otherwise. [Appendix D](https://webmcp.salnikov.no/appendix-d-migration.html) covers migration, now including the trial-to-specified step.

## Issues and contributions

- If a demo fails, or a newer browser or draft breaks it, please [open an issue](https://github.com/webmaxru/webmcp-book-demos/issues/new). Include the folder, your Node.js and browser versions, and the test output.
- Errors in the book text belong in the [book repository's issues](https://github.com/webmaxru/webmcp-book/issues).
- Pull requests that fix a bug are welcome. The listings must stay byte-identical to the book, so a change to a listing file may also need a change in the book.

## License

The code in this repository is released under the [MIT License](LICENSE). The book's text is © 2026 Maxim Salnikov, all rights reserved; it is [free to read online](https://webmcp.salnikov.no/).

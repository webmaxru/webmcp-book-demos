# Chapter 10: WebMCP in Frameworks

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
> In this folder: framework wrappers, `usewebmcp` and the Angular listings
> register through the outgoing trial API; none was verified against
> `window.toolManager` / `naturalLanguageProperties` in this pass, and
> `waitForToolsUntil()` changes host on the specified API. Listings 10.1,
> 10.8 and 10.12 carry the transition handling inline, byte-identical to
> the book; the framework wrappers still need an upstream update.


Runnable code for chapter 10 of *Tools, Not Clicks: Building Agent-Ready Websites with WebMCP*.
Every listing in the chapter is a file here, byte-identical to the book (`node check-listings.mjs path/to/manuscript/10-webmcp-in-frameworks.md` verifies it).

- `trailhead-react/`: Trailhead, the outdoor-gear store, in React 19 + Vite + TypeScript, with WebMCP tools registered through `usewebmcp`.
- `angular/`: the chapter's Angular listings (app-wide tools, a route-scoped tool, a Signal Form as a tool), type-checked and run in Chromium.

## Listings

| Listing | File |
|---|---|
| 10.1 A minimal hook that ties a tool to a component | `trailhead-react/src/agent/use-agent-tool.ts` |
| 10.2 App-wide tools with `useWebMCP` | `trailhead-react/src/agent/AgentTools.tsx` |
| 10.3 `search_products` as a thin wrapper | `trailhead-react/src/agent/search-products.ts` |
| 10.4 One cart for the buttons and the tools | `trailhead-react/src/cart-store.ts` |
| 10.5 A view-scoped, consequential tool | `trailhead-react/src/pages/CartPage.tsx` |
| 10.6 One checkout path, with a commit point | `trailhead-react/src/checkout.ts` |
| 10.7 A confirmation that survives navigation | `trailhead-react/src/confirm-store.ts` |
| 10.8 Showing the person what the agent is doing | `trailhead-react/src/agent/AgentActivity.tsx` |
| 10.9 An app-wide tool in the application config | `angular/src/app.config.ts` |
| 10.10 A tool that lives with its route | `angular/src/routes.ts` |
| 10.11 A Signal Form that is also a tool | `angular/src/stock-alert.ts` |
| 10.12 Tell agents to wait out a route's registrations | `on-route-change.js` |

## Files the book doesn't print

These complete the app minimally; the book describes them but doesn't list them.

- `trailhead-react/src/catalog.ts`: 12 products with NOK prices, `searchProducts()`, `getProduct()`, `compareProducts()`. Shared with the Angular code through `angular/src/catalog.ts`.
- `trailhead-react/src/agent/compare-products.ts`, `cart-tools.ts`: the `compare_products`, `add_to_cart` and `get_cart` wrappers, written like Listing 10.3.
- `trailhead-react/src/pages/ShopPage.tsx`, `ComparePage.tsx`, `src/components/ConfirmDialog.tsx`, `src/App.tsx` (routes and layout), `src/main.tsx` (StrictMode), `src/styles.css`.
- `trailhead-react/hook-demo.html` + `src/hook-demo.tsx`: a test page that exercises Listing 10.1 on its own.
- `trailhead-react/dev/model-context-mock.js`: a test-only stand-in for `document.modelContext`, copied from `fjord-table/dev/` and extended with the `toolcancel` event and Chromium's `TypeError` for a `null` `inputSchema`. The app never loads it.
- `angular/src/catalog.service.ts`, `cart.service.ts`, `stock-alert.service.ts`, `pages.ts`, `main.ts` (JIT bootstrap for the test build; it exposes two services on `window` for the tests).

## Run it

```bash
cd trailhead-react
npm install
npm run dev                  # http://localhost:5173, works as a normal store in any browser
npm run build && npm test    # Playwright, WebMCP from the mock
npm run build && npm run test:chrome   # Playwright, WebMCP from Chromium (--enable-features=WebMCPTesting)

cd ../angular
npm install
npm test                     # tsc + esbuild + Playwright with the mock
npm run test:chrome          # the same against Chromium's own WebMCP

cd ..
npm install
npm test                     # Listing 10.12, Chromium 156 and a Chrome 160-shaped shim
npm run test:chrome          # the same
```

Listing 10.12 aborts the previous route's controller, registers the next route with `Promise.allSettled()`, passes that promise to `waitForToolsUntil?.()`, and returns it. A synchronous `InvalidStateError` or `NotAllowedError` is caught so the return still happens. Any other exception is rethrown. A rejected `registerTool()` leaves the tools that succeeded; Listing 5.7 is the rollback. On Chromium 156 the method is absent, the optional call does not throw, and `onRouteChange` still returns the batch promise. The shim checks that the promise stays pending until every registration in the new route has settled, including a rejection, that the previous route's tool is aborted first, and that those two synchronous errors do not drop the return.

To try the store with a real agent, open it in Chrome with `chrome://flags/#enable-webmcp-testing` enabled (see `fjord-table/README.md` and chapter 9).

## Test results

2 November 2026 (second edition): Playwright 1.64.1, Chromium 156.0.8078.4 (Chrome 156 is the Stable channel since 20 October 2026). Versions: React 19.3.1, React Router 8.4.0, usewebmcp 6.0.3, Vite 8.3.4, TypeScript 7.0.2, Angular 22.2.2.

| Suite | Mock | Chromium WebMCPTesting | Run |
|---|---|---|---|
| `trailhead-react` (12 tests) | 12 passed | 12 passed | 2 November 2026 |
| `angular` (5 tests, after `tsc` and an esbuild bundle) | 5 passed | 5 passed | 14 October 2026 (listings unchanged since) |

Changed in the second edition: `src/checkout.ts` refuses with `CART_CHANGED` when the cart changed while the person was confirming (Chrome's "stale workflow state" best practice), `src/pages/CartPage.tsx` describes that outcome, and `tests/run-tests.mjs` has a test for it.

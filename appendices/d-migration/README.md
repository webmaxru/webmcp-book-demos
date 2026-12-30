# Appendix D: migration notes — examples and tests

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
> Listings D.3, D.4 and D.5 stay the trial-API era they describe;
> Listing D.6 (`after/register-agent-tool.js`) is the transition
> helper. The "before" listings stay deliberately legacy. Results below
> are historical unless they say December 2026.


Companion folder for Appendix D of *Tools, Not Clicks: Building Agent-Ready Websites with WebMCP* (book repo: `appendices/d-migration/`): moving from `navigator.modelContext` and `provideContext()` through the outgoing trial API (`document.modelContext` in Chrome/Edge) to the specified API (`window.toolManager` + `naturalLanguageProperties`).

| File | In the book |
|---|---|
| `before/fjord-tools.before.js` | Listing D.1 — Fjord Table's tools with `provideContext()` / `clearContext()` and `client.requestUserInteraction()` (early-2026 shape) |
| `before/register-unregister.before.js` | Listing D.2 — `registerTool()` / `unregisterTool(name)` on `navigator.modelContext` |
| `after/fjord-tools.js` | Listing D.3 — the same tools on `document.modelContext` with an `AbortController` per view |
| `after/tool-set.js` | Listing D.4 — a view-scoped tool set that replaces `provideContext()`'s "swap the tools" pattern |
| `after/detect.js` | Listing D.5 — feature detection that spots the legacy namespace |
| `after/register-agent-tool.js` | Listing D.6 — one transition helper, specified API first |
| `tests/run-tests.mjs` | The checks described below |
| `tests/fixtures/*.html` | Test pages with a fake Fjord Table back end (`availability`, `bookings`, `confirmBooking`) — test-only |
| `tests/legacy-mock.js` | DEV-ONLY stand-in for the early-2026 `navigator.modelContext` shape, so the "before" listings can be exercised; loaded only with `?mock` |

All six listings are byte-identical to the book. The "before" files are deliberately the old API: they don't work in current browsers, which is the point.

## Run the tests

```bash
npm install
npx playwright install chromium
npm test
```

The test serves this folder on `http://localhost:<random port>` (a secure context) and launches Chromium with `--enable-features=WebMCPTesting`.

1. `node --check` on all six listings.
2. The "after" code (D.3–D.5) against Chromium's real WebMCP: both tools register with their annotations, `executeTool()` runs `search_availability`, `book_table` goes through the page's confirmation (yes and no), `view.abort()` unregisters both and fires `toolchange`, the tool set swaps only its own tools and rejects duplicate names, and `webmcpStatus()` says `'current'`.
3. The "before" code in Chromium 156: `navigator.modelContext` doesn't exist, so Listing D.1's guard registers nothing and Listing D.2 throws `TypeError`.
4. The "before" code against the dev-only mock of the old shape: `provideContext()` sets both tools, `book_table` calls `requestUserInteraction()`, `clearContext()` wipes them, and `unregisterTool(name)` removes by name.

## Result (2 November 2026, second edition)

21 of 21 checks pass in Chromium 156.0.8078.4 (Chrome for Testing, Playwright 1.64.1) with `WebMCPTesting`, re-run on 2 November 2026 against the spec draft of 27 October 2026 (same IDL as the 15 October draft). Changes since the first edition: Listing D.4's `createToolSet().replace()` now rolls back a failed set (all or nothing, as Chrome's best-practices page recommends since 30 October 2026), with a new check for it, and Listing D.3's header comment names the 27 October draft. Since the first-edition tech review, `book_table` in Listing D.3 returns chapter 11's result shapes (`status: 'booked'`, or `status: 'cancelled_by_user'` when the guest declines).

# Appendix D: migration notes — examples and tests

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
> Listings D.3, D.4 and D.5 stay the flat-shape era they describe;
> Listing D.6 (`after/register-agent-tool.js`) is the December dual-shape
> helper. The "before" listings stay deliberately legacy. Results below
> are historical unless they say December 2026.


Companion folder for Appendix D of *Tools, Not Clicks: Building Agent-Ready Websites with WebMCP* (book repo: `appendices/d-migration/`): moving from `navigator.modelContext` and `provideContext()` to the December 2026 dual shape (`document.modelContext` flat shape in Chrome, `window.toolManager` + `naturalLanguageProperties` in spec text).

| File | In the book |
|---|---|
| `before/fjord-tools.before.js` | Listing D.1 — Fjord Table's tools with `provideContext()` / `clearContext()` and `client.requestUserInteraction()` (early-2026 shape) |
| `before/register-unregister.before.js` | Listing D.2 — `registerTool()` / `unregisterTool(name)` on `navigator.modelContext` |
| `after/fjord-tools.js` | Listing D.3 — the same tools on `document.modelContext` with an `AbortController` per view |
| `after/tool-set.js` | Listing D.4 — a view-scoped tool set that replaces `provideContext()`'s "swap the tools" pattern |
| `after/detect.js` | Listing D.5 — feature detection that spots the legacy namespace |
| `after/register-agent-tool.js` | Listing D.6 — one helper for both registration shapes (December 2026) |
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

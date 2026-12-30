# Chapter 13 · Privacy, Consent and the Human in the Loop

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
> In this folder: `toolactivated` / `toolcancel` / `toolchange` were
> removed from the specified API, so consent/presence UI must not depend
> on lifecycle events — wrap `execute()` instead. Listings below are
> trial-API code and attach nothing on the specified surface.


Runnable examples for Chapter 13 of *Tools, Not Clicks: Building Agent-Ready Websites with WebMCP*: Trailhead's checkout, built so that an order never completes without a person.
Every listing file below is byte-identical to the code printed in the chapter.

| File | Listing | What it is |
|---|---|---|
| `trailhead/confirm-sheet.js` | 13.1 | The page's own confirmation sheet: exact order, 800 ms arming delay, trusted clicks only, Back/Esc decline, abort-aware |
| `trailhead/checkout-tools.js` | 13.2 | `get_cart` (summaries, not secrets) and `checkout` (consequential; waits for the person; ends on sign-out) |
| `proposal/request-user-input.webidl` | 13.3 | The `requestUserInput()` IDL proposed in webmcp PR #204. Reference only: not in the spec, not implemented, nothing to run |
| `trailhead/session-tools.js` | 13.4 | Registers the tools only while someone is signed in |
| `trailhead/agent-presence.js` | 13.5 | Announces agent activity in a live region using `toolactivated` / `toolcancel` and localised tool titles |

Fill-in files (not printed in the book):

- `trailhead/store.js`: in-memory session, cart (a 3,499 NOK tent and two 1,899 NOK sleeping bags), account summaries and order service.
- `index.html`, `app.js`: a tiny page that wires the listings together.
- `dev/model-context-mock.js`: a single-document stand-in for `document.modelContext` used by one test in a browser without WebMCP. Dev and test only.

The listings are framework-neutral DOM modules; the React version of Trailhead is in Chapter 10's folder.

## Run it

```sh
npm install
npx playwright install chromium
npm test        # syntax + mock + real Chromium with --enable-features=WebMCPTesting
npm start       # serve the page; enable chrome://flags/#enable-webmcp-testing to see the tools
```

The test runner serves the page as `https://shop.trailhead.example` through Playwright request routing.

## What passed (2 November 2026, Chromium 156.0.8078.4, Playwright 1.64)

16 of 16 (re-run on 2 November 2026; first run in the tech review, 15 October 2026):

- `node --check` on all 7 JavaScript files.
- Mock (plain Chromium): tools follow the session; declining returns a `cancelled_by_user` value; the presence banner announces the call.
- Real Chromium (WebMCPTesting):
  - No tools while signed out, `get_cart` (`readOnlyHint`) and `checkout` (`consequentialHint`) after sign-in, none after sign-out.
  - `get_cart` returns exactly `lines`, `total` (7,297 NOK), `shipTo: "Oslo 0150"` and `payWith: "Visa ending 4242"`.
  - `checkout` opens the sheet with focus on its heading; a scripted `click()` and a trusted click before the arming delay do nothing; after the delay, a Playwright click places order `TH-100200`. That Playwright click is `isTrusted: true`, which is the point of the chapter's section on issue #288.
  - Back and Esc both return `{ status: "cancelled_by_user", message }` (Chapter 11's convention) and place nothing.
  - Checkout with an empty cart returns `{ status: "error", code: "CART_EMPTY", message }` and opens no sheet.
  - The caller aborting closes the sheet, rejects with `AbortError` and the banner says the assistant stopped.
  - Signing out mid-checkout returns `{ status: "refused", code: "SESSION_ENDED", message }`.
  - A tool call does not give the page user activation (`isActive` and `hasBeenActive` both `false` inside `execute`). Note: Playwright's `evaluate()`/`waitForFunction()` count as user gestures, so this probe runs entirely from page script.

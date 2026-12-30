# Chapter 14 — Testing, Debugging and Evals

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
> In this folder: mocks and shims here are Chrome trial-API doubles.
> Specified-API testing uses the `toolManager`/`ToolSource` mock in
> `fjord-table/dev/tool-manager-mock.js` (single-argument registration,
> enum annotations, `tool.execute()` resolving to the value).


Runnable examples for Chapter 14 of *Tools, Not Clicks: Building Agent-Ready Websites with WebMCP*.
Every numbered listing in the chapter is here, byte-for-byte identical to the code printed in the book.

## Files and listings

| File | Listing | What it is |
|---|---|---|
| `trailhead-tools.js` | 14.1 | Trailhead's `search_products` and `add_to_cart`, built by a factory so tests can inject fakes |
| `tests/trailhead-tools.test.js` | 14.2 | Unit tests for the execute callbacks (`node:test`, no browser) |
| `webmcp-cdp.js` | 14.3 | A driver for the experimental `WebMCP` domain of the Chrome DevTools Protocol |
| `tests/fjord-table.cdp.test.js` | 14.4 | Fjord Table driven over the DevTools Protocol, with a human click in the site's dialog |
| `evals/fjord-table.evals.json` | 14.5 | A task suite in the `evals.json` format of Chrome's `webmcp-evals`, plus DOM `assertions` |
| `evals/matcher.js` | 14.6 | Argument matching with `webmcp-evals`' semantics (subset objects, strict arrays, `$` constraints) |
| `evals/run-evals.js` | 14.7 | The eval runner: agent → calls over CDP → trajectory score → page checks |
| `instrument-tool.js` | 14.8 | Real-user measurement: wrap `execute()` to report outcome and duration, never content |

Support code (not printed in the book):

| File | What it is |
|---|---|
| `tests/fixtures/fakes.js` | In-memory catalogue (prices in NOK), cart and recording UI for the Trailhead tests |
| `tests/fixtures/serve.js` | Tiny static server and a date with open tables in Fjord Table's fake backend |
| `tests/fixtures/scripted-agents.js` | Deterministic "careful" and "sloppy" agents used to test the eval harness |
| `tests/pages/trailhead.html` | Test page that registers instrumented Trailhead tools |
| `tests/rum.test.js` | Tests for Listing 14.8, with the dev mock and with Chromium's own WebMCP |
| `tests/evals.test.js` | Tests for Listings 14.5–14.7 against the live Fjord Table page |
| `tests/test-agent.test.js` | Chapter 9's Test Agent (`../09-first-webmcp-app/test-agent.js`, unchanged) with a scripted planner, booking in the Fjord Table page from inside it |
| `evals/fjord-table-page.js` | Opens Fjord Table's booking view with the CDP driver attached and plays the person who confirms |
| `evals/chat-agent.js` | Agent adapter for any OpenAI-compatible Chat Completions endpoint |
| `evals/run.js` | Command line for running the suite with a scripted or real agent |
| `evals/results/` | Raw reports of the two real-model runs described in the chapter |
| `tests/run-all.js` | `npm test`: runs every check below |

The Fjord Table tests serve the app from `../../fjord-table/` in this repository (the demo from Chapters 4–5); nothing there is modified. The RUM test borrows `../../fjord-table/dev/model-context-mock.js` as its dev-only `document.modelContext` mock.

## Run the tests

```sh
cd chapters/14-testing-debugging-evals
npm install
npx playwright install chromium
npm test
```

Playwright is pinned to 1.64.1, which installs Chromium 156.0.8078.4. Listing 14.4 launches that browser with `--enable-features=WebMCPTesting` only. A newer Playwright release ships a newer Chromium on which that flag alone does not expose tools to the DevTools Protocol `WebMCP` domain.

`npm test` runs, in order: `node --check` on every JavaScript file; the unit tests; the RUM tests with the mock; the RUM tests with Chromium's own WebMCP; the Fjord Table protocol tests; the eval-harness tests; and Chapter 9's Test Agent in the page. The last four launch Chromium with `--enable-features=WebMCPTesting` (the switch behind `chrome://flags/#enable-webmcp-testing`). The protocol tests need a real Chromium: the DevTools Protocol's `WebMCP` domain has no mock.

Result on 15 October 2026, re-run from a fresh clone during the technical review, after the Trailhead tools and `instrumentTool()` adopted Chapter 11's result convention and Fjord Table's `book_table` moved to it (Node 22.23, Playwright 1.64, Chromium 156.0.8078.4):

```
ok   node --check … (17 files)
ok   unit tests  (pass 4, fail 0)
ok   RUM, mock WebMCP  (pass 3, fail 0)
ok   RUM, Chromium WebMCP  (pass 4, fail 0)
ok   Fjord Table over CDP  (pass 3, fail 0)
ok   eval harness  (pass 5, fail 0)
ok   Test Agent (Chapter 9), in the page  (pass 2, fail 0)

all checks passed
```

Second edition, 2 November 2026: `npm test` re-run unchanged (Node 22, Playwright 1.64, Chromium 156.0.8078.4): the same 17 `node --check` passes and 4 + 3 + 4 + 3 + 5 + 2 tests, all checks passed. No listing changed (the WebMCP IDL is identical in the 27 October 2026 draft), and every listing in the rewritten chapter was compared byte for byte with its file here. The real-model eval runs were not repeated for the second edition.

## Run the evals against a real model

```sh
EVAL_BASE_URL=https://api.openai.com/v1 EVAL_API_KEY=… EVAL_MODEL=… \
  node evals/run.js --agent=chat --runs=5
```

`EVAL_EXTRA_BODY` (a JSON object) is merged into every request, e.g. `'{"reasoning_effort":"none"}'` for models whose Chat Completions endpoint refuses function tools with reasoning enabled.

`evals/results/` holds the two runs described in the chapter, both against `gpt-6-sol` on 14 October 2026, five runs per case:

- `2026-10-14-gpt-6-sol-first-run.txt`: the first version of the suite, with no `assertions` and the third case asking for 17:00. Cases 1–2 passed 5/5; case 3 failed 5/5 because no 17:00 table for five existed and the model (correctly) asked the user about 17:30 instead.
- `2026-10-14-gpt-6-sol-after-fix.txt`: the suite as printed (17:30, with DOM assertions): 15/15.

Five runs of three cases against one model is a smoke test, not a benchmark.

## Observed in Chromium 156 (14 October 2026, re-confirmed 15 October 2026; the test suite passed again on 2 November 2026)

- `WebMCP.toolsAdded` fires once per registration, with `frameId` and the registration's stack trace; `WebMCP.enable` replays it for tools already registered.
- `invokeTool` with an unknown tool name fails the command with `Tool not found`.
- A throwing tool → `toolResponded` with status `Error`, empty `errorText` and the page's exception.
- `cancelInvocation` → the tool's `signal` aborts, `toolcancel` fires on the page, status `Canceled`.
- Object results arrive in `toolResponded.output` as objects.
- The synchronous start of an `async execute` ran before the page's `toolactivated` listener (the draft fires the event first).
- `getTools()` returns all four annotations with defaults filled in (`debugging` included) when any annotation was given, and no `annotations` member otherwise.

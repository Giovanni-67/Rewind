# Rewind

**Reproduce the failure, not just the error.**

Rewind is a privacy-focused developer tool for turning browser interactions
into reproducible debugging evidence. It combines a
consent-gated recorder, a structured replay plan, and Playwright-based
verification to distinguish the original bug from unrelated failures.

## Why Rewind

A user encounters a checkout error and reports that their order failed. The
developer may have an exception and a screenshot, but neither explains which
actions led to the failure. Reconstructing those actions manually takes time,
while copying an entire user session can expose information that the developer
does not need.

Rewind starts with a narrower question: can a browser failure be reproduced
from a minimal sequence of actions without carrying the user's original form
values into the replay?

## From browser interaction to verified reproduction

```mermaid
flowchart LR
    A["Browser interaction"] --> B["Consent and capture"]
    B --> C["Structured replay plan"]
    C --> D["Validate and replay"]
    D --> E["Compare outcomes"]
    E --> F["Debugging report"]
```

1. **Capture.** The page recorder records only registered actions after
   recording is enabled. It retains a rolling history of up to 20 actions and
   records a normalized failure code.
2. **Prepare.** The action identifiers and failure code form a versioned JSON
   plan. The runner validates the supported sequence before opening a replay
   page.
3. **Reproduce.** Playwright executes the actions in a fresh offline Chrome
   context using synthetic input rather than the recorded form values.
4. **Verify.** The runner compares the observed action sequence, failure code,
   and success confirmation to determine whether the original defect was
   reproduced.

In the current checkout example, a browser adds a product, enters fictional
credentials, and attempts to place an order. The same recorded plan is replayed
against three controlled application variants:

```json
{
  "plan": {
    "version": 1,
    "steps": ["add", "email", "submit"],
    "failure": "CART_EMPTY"
  },
  "results": {
    "broken": "REPRODUCED",
    "fixed": "NOT_REPRODUCED",
    "other": "DIFFERENT_FAILURE"
  }
}
```

Two errors can have the same message format but different underlying failures.
The replay therefore distinguishes a matching defect from a separate exception,
and requires a success confirmation before reporting that the original defect
was not reproduced. Unsupported plans are blocked, and mismatching evidence is
reported as inconclusive.

## Technical design

Rewind is built with JavaScript (ES modules), Node.js, and Playwright.

- **Data minimization at capture.** The recorder identifies known DOM elements
  by object identity, checks their expected types, and excludes private
  subtrees and unregistered fields. It records the email interaction but not
  the email value, ignores the password field, and never exports the raw
  exception message. Withdrawal clears the in-memory recording.
- **Structured, bounded replay.** The runner accepts a fixed action contract,
  not arbitrary JavaScript. Each replay uses a fresh browser context with
  blocked network requests, disabled service workers, and operation timeouts.
- **Verification separate from execution.** Running the recorded actions is
  not enough to establish reproduction. The outcome is classified using
  independently observed browser state, including the expected confirmation
  on the fixed fixture.

| Component | Responsibility |
| --- | --- |
| [`recorder.js`](recorder.js) | Consent, capture policy and bounded action history |
| [`runner.js`](runner.js) | Plan validation, browser replay and verdict evaluation |
| [`checkout.html`](checkout.html) | Synthetic broken, fixed and unrelated-failure variants |
| [`demo.js`](demo.js) | CLI orchestration and JSON report |
| [`test.js`](test.js) | Capture and reproduction integration checks |

See [Architecture](docs/architecture.md) for the data contract, recorder
lifecycle, privacy boundary, and replay verification details.

## Getting started

Use **Node.js 24** (recommended), npm, and an installed copy of Google Chrome.

```sh
git clone https://github.com/Giovanni-67/Rewind.git
cd Rewind
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run demo
```

The demo runs locally without API keys or cloud services. It prints the report
and writes it to `.local/report.json`. Each run replaces that file.

## Project direction

The public implementation covers the synthetic checkout and its supported
action sequence. Future development will focus on a reusable recording SDK,
an extensible privacy policy, asynchronous and network-dependent failures,
and exporting verified reproductions as regression tests. AI-assisted
diagnosis of sanitized evidence is a future layer, built on the same separation
between recording, replay and verification.

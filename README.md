# Rewind

**Turn a bug report into reproducible evidence.**

Rewind is an early-stage, privacy-conscious debugging tool for web applications.
The current proof of concept captures a consented sequence of browser actions
in a synthetic checkout and replays that sequence to determine whether the
original failure occurs again.

An error message alone rarely explains how to reproduce a bug. Rewind brings
privacy-conscious capture, deterministic replay, and failure verification
together, with the long-term goal of producing useful regression tests.

## What works today

- Consent-gated capture of explicitly registered browser actions.
- Bounded history with a maximum of 20 actions.
- Structural action identifiers and normalized failure codes instead of typed
  email/password values or raw exception text in the exported plan.
- Replay using synthetic input in fresh, offline Playwright browser contexts.
- Distinct verdicts for the original failure, fixed behavior, and unrelated
  failure in the controlled checkout.

This is a local prototype for one synthetic fixture, not a production session
recorder or hosted debugger.

## Architecture

```mermaid
flowchart TD
    A["Synthetic checkout"] --> B["Consent and registered target checks"]
    B --> C["Bounded action history and failure code"]
    C --> D["Versioned JSON plan"]
    D --> E{"Validate replay plan"}
    E -->|Rejected| F["BLOCKED"]
    E -->|Accepted| G["Fresh offline Playwright context"]
    G --> H["Replay with synthetic values"]
    H --> I["Compare actions, failure and confirmation"]
    I --> J["Local report"]
```

The recorder runs inside the page. The Node.js runner validates the plan,
executes the replay, and evaluates the result. Read the
[architecture documentation](docs/architecture.md) for the full data flow.

## Getting started

**Requirements:** Node.js 24 recommended, npm, and installed Google Chrome.

```sh
git clone https://github.com/Giovanni-67/Rewind.git
cd Rewind
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run demo
```

The CLI prints a report and writes it to `.local/report.json`. Running the
demo again overwrites that file. No API keys, cloud services or development
server are required.

## Example

The synthetic checkout adds a product, fills fictional input and attempts to
place an order. The recorder saves only the structural action sequence and a
normalized failure code. Replay then runs three controlled variants:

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

| Verdict | Meaning |
| --- | --- |
| `REPRODUCED` | Expected actions and known original failure match. |
| `NOT_REPRODUCED` | Expected actions complete successfully without a recorded failure. |
| `DIFFERENT_FAILURE` | Expected actions produce another normalized failure in the fixture. |
| `INCONCLUSIVE` | Actions or success/failure evidence do not match. |
| `BLOCKED` | The plan is rejected before replay begins. |

## Technology and repository structure

Built with JavaScript (ES modules), Node.js, Playwright, and the Node.js test
runner.

| File | Responsibility |
| --- | --- |
| [`checkout.html`](checkout.html) | Controlled checkout fixture. |
| [`recorder.js`](recorder.js) | Consent, registered actions, and bounded capture. |
| [`runner.js`](runner.js) | Validated replay and verdict evaluation. |
| [`demo.js`](demo.js) | CLI and JSON report. |
| [`test.js`](test.js) | Integration and replay validation tests. |

## Privacy

The recorder starts paused. It accepts known DOM nodes, checks the expected
element and input types, and ignores private subtrees. Withdrawing consent
clears the live buffer. The host page can still contain raw data, so this is
not a general-purpose redaction guarantee. Use synthetic data only.

## Roadmap

Planned work includes a reusable recording SDK, an extensible privacy policy,
reproduction of asynchronous and network-dependent failures, AI-assisted
analysis of sanitized evidence, and regression-test export. These are not
features of the current public prototype.

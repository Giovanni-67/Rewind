# Architecture

Rewind's current implementation separates capture, validation, reproduction,
and reporting for a controlled checkout fixture.

## End-to-end flow

```mermaid
sequenceDiagram
    participant P as Synthetic page
    participant R as Recorder
    participant N as Node runner
    participant B as Fresh browser context
    participant D as Local report
    N->>P: Load checkout fixture
    N->>R: Enable consent
    P->>R: Browser click, input or error
    R->>R: Check policy and retain action ID
    N->>R: Snapshot
    R-->>N: Versioned steps and failure code
    N->>N: Validate supported replay plan
    N->>B: Replay with synthetic input
    B-->>N: Observed actions, failure and confirmation
    N->>D: Write verdict
```

## Capture and consent

[`recorder.js`](../recorder.js) maps the exact `add`, `email`, and `submit`
DOM elements to fixed action names. A copy of an element's markup is not
the same DOM object and does not match that Map entry.

The recorder checks consent, whether a failure has been recorded, browser
event eligibility, registered node identity, the current identifier, private
subtrees, and the expected element/input type. Consecutive email edits collapse
into a single action identifier. Unregistered password input is ignored.

```mermaid
flowchart LR
    A["Installed: paused"] -->|Enable consent| B["Capturing"]
    B -->|Error recorded| C["Capture halted"]
    B -->|Disable consent| A
    C -->|Disable consent| A
    C -->|Enable consent again| B
```

Every call to `consent()` resets the action list and failure code.
`snapshot()` returns an action-list copy. When the list reaches 20 entries,
the oldest action is discarded.

## Evidence contract and privacy boundary

A version-1 plan has three keys: `version`, `steps`, and `failure`. This
prototype records the known `CART_EMPTY` code and normalizes other captured
errors to `UNKNOWN`.

```mermaid
flowchart TD
    A["Host DOM / raw error"] --> B["Recorder allowlist"]
    B --> C["Action IDs and normalized failure code"]
    C --> D["Validated replay plan"]
    D --> E["Synthetic input"]
    E --> F["Local report"]
```

The fixture's raw error deliberately contains the fictional email. The recorder
does not export the message or typed values. Withdrawal clears the live
recording, but previously exported copies and host logs are separate.

## Reproduction and verdicts

[`runner.js`](../runner.js) validates the three-key plan before opening a
fresh Chrome context. Only the exact sequence `add`, `email`, `submit`
and known original failure code are currently supported.

The runner uses offline contexts, blocks service workers and intercepted
requests, sets operation timeouts and closes each context when finished.
It interprets the known action IDs and fills an invented email; captured
data never becomes executable JavaScript.

The verdict compares observed actions, normalized failure, and the
`Confirmed` output. This distinguishes reproducing the known defect from
encountering an unrelated error or successful behavior.

## Verification

Run `npm test` from the repository root. [`test.js`](../test.js) covers
capture without typed values or raw exception messages, consent withdrawal,
private targets, cloned DOM nodes, capture bounds, malformed plans, and
replay against the three fixture variants.

The experiment is limited to a synchronous local fixture and its exact
replay contract. Offline browser contexts are not operating-system
sandboxes. There is no production telemetry, backend, arbitrary-site
capture, or AI integration in this public implementation.

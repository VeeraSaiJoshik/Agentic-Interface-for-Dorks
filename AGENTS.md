# Working in this repository

Read docs/BRIEF.md before starting work. Anything outside "What done looks like", or listed under "Not building", needs my OK first.

For current implementation work, use the [first milestone](docs/feature-list.md#first-milestone-talk-to-the-built-in-agent) to choose one task and its acceptance check. Keep the upstream workflow in [CONTRIBUTING.md](CONTRIBUTING.md) handy for browser changes.

## Source and verification

1. Work in the tracked Zen overlay under `src/`. Surfer imports it into the local `engine/` checkout. When editing in the engine, review the exported diff before handing off.
2. Follow the existing [coding style](docs/coding-style/README.md) and [TypeScript conventions](docs/typescript/README.md). Look in the neighboring component and test directory before introducing a new abstraction.
3. Use a disposable profile for browser work. Use fixtures for connector tests. Keep OAuth credentials inside the connector and check grants on every read, including reopen and refresh.
4. On an initialized build, run the relevant browser-chrome suite, then `npm run lint` and `npm run typecheck` for browser code changes. Report which checks ran, the observed result, and anything still unverified.

## Builds

Note that there are different commands for building this project.

`npm build` builds the entire project while `npm build:ui` builds just the UI elements. Prefer building just UI where possible as running `npm build` will take upwards of 30 minutes. 

## Handoffs and prose

Lead with the result or next action. Number multi-step work, keep lists to five items, state progress, and use concrete time units for estimates. After changes, say what works. For errors, give the location, cause, and fix. After three failed fixes, stop and identify the doubtful assumption. Ask one short question if scope is ambiguous. Confirm destructive actions. End with one action doable in under two minutes.

Use the installed Humanizer skill in embedded mode for documentation, README text, code comments, docstrings, commits, pull requests, and issues. Preserve technical meaning and identifiers. Apply it to chat only on request.

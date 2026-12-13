# Zen browser baseline

AID starts from Zen [`1.26b`](https://github.com/zen-browser/desktop/releases/tag/1.26b), commit `a9b6d24f890de22ec0ea6b547d278431a2c02ed1`. The fork includes one more upstream commit, `137e73850fc14c6e559bf0a9cfa29a1fd3c6a763`, which adds Notion and Figma integrations.

[Fork cleanup PR #1](https://github.com/VeeraSaiJoshik/Agentic-Interface-for-Dorks/pull/1) landed on `dev` at `71a85d702b49f7ff6f8b6512cbaca1b9d86351cc`. It removed Zen release and triage automation and disabled the updater for local development builds. To inspect the fork changes through that merge, run `git diff 137e73850..71a85d702`.

## Apple Silicon smoke test

On December 13, 2026, the local Surfer build reported Gecko 162.0 and source commit `2dc4985894801b94a34150954ef95ffa808d326c`, which includes the updater change. A fresh profile opened `about:license` in a vertical tab. After pinning it, the walkthrough switched workspaces using the workspace buttons and verified that the pin was visible again on return. All 12 tests in the upstream pinned-tab suite passed.

The toolbar command checks passed. Two additional split-pane tests timed out while moving a pane and checking its toolbar tint, then left tabs open at teardown. The workspace test also timed out waiting for animations to stop in the windowed run. It passed all eight checks on an isolated headless rerun.

To repeat the check on an initialized Apple Silicon build, run `(cd engine && ./mach run --temp-profile)`, pin a new vertical tab, and switch to another workspace and back. Run `npm test -- pinned --headless` for the pinned-tab suite. The test wrapper grants the macOS content process read access to the tracked overlay used by the development build.

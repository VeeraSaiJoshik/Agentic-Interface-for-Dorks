# Agentic Interface for Dorks

AID is an open-source desktop browser forked from Zen. Built-in specialists work alongside you on the sites you already use. You choose their context and tell them what you want done. Keep workspaces, vertical tabs, and ordinary browsing familiar. The library earns trust as each specialist handles recurring jobs reliably and gives you a way to inspect, correct, or stop its work.

## What done looks like

Set up the Coursework specialist to check selected Blackboard courses each morning. Keep typing in another tab while it works. The briefing opens in a background tab with newly posted grades first, followed by each course's current overall grade and its change since the last successful check. Tell the specialist “only show biology” and the same routine follows that instruction next time.

## Product and architecture

- Start on Apple Silicon macOS with a tagged Zen release, Gecko, and Surfer. Keep sidebar and workspace patches small.
- Start with Coursework. Put task permissions and browser actions in a shared TypeScript runtime that future specialists can use. The browser checks each structured tool call against the approved tabs, sites, and actions. Users can see progress, pause the agent, or take over.
- Use Firefox JSWindowActors for scoped page inspection and typed actions. Use ordinary background tabs in a dedicated workspace and Firefox Containers to separate accounts. Working in an existing signed-in session requires user approval.
- Artifacts include cited briefs, spreadsheets, and pinnable live views. Users can reopen and edit them, and export where appropriate. Render validated view definitions in browser tabs. Store layouts, filters, and cached data in profile-local SQLite.
- Refresh on open or on demand through approved OAuth-backed connectors without a model call. Later workflows include a read-only GitHub dashboard and a unified inbox across Gmail and Outlook.

## Not building

A new engine, mobile browser, general-purpose automation platform, always-on cloud browsing, universal site support, and a full email client are outside v1. Actions with external effects, including sending email, submitting forms, and merging PRs, require supervision. Models and generated artifacts must never receive raw cookies, OAuth tokens, or unrestricted browser controls.

# Agentic Interface for Dorks

A desktop browser forked from Zen for people who want an agent to research selected tabs, build reusable artifacts, or handle routine web tasks. Keep workspaces, vertical tabs, and ordinary browsing familiar. Agents are available on demand.

## What done looks like

Ask for a GitHub PR dashboard, choose an account and approve repositories. See open PRs you authored, review requests, and CI status. Pin the view, restart the browser, and reopen it. The browser fetches updated PRs and checks directly. The view shows its sources, approved repositories, permissions, and last successful refresh.

## Product and architecture

- Start on Apple Silicon macOS with a tagged Zen release, Gecko, and Surfer. Keep sidebar and workspace patches small.
- Start with Research and Artifact Builder in a shared TypeScript runtime. The browser checks each structured tool call against the approved tabs, sites, and actions. Users can see progress, pause the agent, or take over.
- Use Firefox JSWindowActors for scoped page inspection and typed actions. Use ordinary background tabs in a dedicated workspace and Firefox Containers to separate accounts. Working in an existing signed-in session requires user approval.
- Artifacts include cited briefs, spreadsheets, and pinnable live views. Users can reopen and edit them, and export where appropriate. Render validated view definitions in browser tabs. Store layouts, filters, and cached data in profile-local SQLite.
- Refresh on open or on demand through approved OAuth-backed connectors without a model call. Start with read-only GitHub GraphQL. The next workflow is a unified inbox across Gmail and Outlook using the Gmail API and Microsoft Graph.

## Not building

A new engine, mobile browser, general-purpose automation platform, always-on cloud browsing, universal site support, and a full email client are outside v1. Actions with external effects, including sending email, submitting forms, and merging PRs, require supervision. Models and generated artifacts must never receive raw cookies, OAuth tokens, or unrestricted browser controls.

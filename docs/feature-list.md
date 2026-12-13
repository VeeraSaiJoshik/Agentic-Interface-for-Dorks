# Browser feature list

## First milestone: talk to the built-in agent

Open the agent from the browser, send a message, and read its reply in the same panel. One supported provider is enough. All model usage must come from the user's existing Claude or ChatGPT subscription. If the plan cannot cover a request, stop and explain why. The browser needs no separately billed API key or third-party agent service.

| ID | Feature and behavior | Acceptance check |
| --- | --- | --- |
| B1 | Desktop browser baseline. Start from a tagged Zen release on Apple Silicon macOS. Keep changes in the tracked Zen overlay and use Surfer to build the Gecko browser. Record the tag, commit, and fork changes so later browser patches can be reproduced. | Launch a disposable profile, open a vertical tab, pin it, and switch workspaces. Run the upstream pinned-tab suite. [Baseline and smoke test](zen-baseline.md) · [Build workflow](../CONTRIBUTING.md) |
| M1 | Connect an existing subscription. For the proposed ChatGPT implementation, use its documented sign-in and plan-sharing flow for open-source apps. Enable messages after the user grants plan usage. | In a disposable profile with no API key configured and additional credit spending disabled, connect an eligible account. Verify the provider attributes the exchange to that plan. Decline plan sharing and confirm the panel explains what permission is missing. |
| M2 | Built-in conversation. Send the text the user enters and the conversation context needed for a follow-up. Display the reply in the browser panel. | Ask “Remember the word cedar,” then “Which word did I give you?” The panel displays the answer from the same conversation. When the provider reports a usage limit, show it and stop. |

ChatGPT is the proposed first provider. Its official integration sends requests directly to OpenAI using permission to draw on the user's plan. Claude remains a candidate if a supported subscription route fits the browser UI. Anthropic distinguishes hosting its unmodified Claude Code client from routing subscription requests through a third-party app. [OpenAI integration guide](https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt) · [Anthropic integration terms](https://code.claude.com/docs/en/legal-and-compliance)

## Later: answer questions about approved tabs

“Go check each of my grades and show me visually.” The student asks once, chooses which Blackboard tabs and courses Coursework may read, and receives a browser tab containing the artifact the agent built. For example, the agent could use a bar for each course overall and a table of posted assignment grades grouped by course. The student can follow a grade back to Blackboard or ask for a different view of the same results.

Coursework is the first planned use of the agent after conversation works. Morning briefings repeat it on a schedule. A GitHub dashboard and a combined inbox illustrate how the same browser features serve other requests. [Product brief](BRIEF.md) · [Coursework scenario](coursework-specialist.md)

### 1. Ask a question and gather the evidence

| ID | Feature and behavior | Acceptance check |
| --- | --- | --- |
| C1 | Specialist entry point. Accept a plain-English request in the browser. For a grade request, let the student choose the signed-in Blackboard tabs and courses Coursework may inspect. Show the account, courses, and requested reads before the student grants access. Keep each account in its own Firefox Container. | With two accounts and two synthetic courses, approve one course in one account. The run uses that session and reads only that course. Declining approval leaves the grade data unread. |
| C2 | Browser-enforced task permissions. A shared TypeScript runtime accepts structured calls. The browser checks the current grant for the account, course, site, tab, and action before each read. The specialist interprets results. The browser retains control of the session and never exposes raw cookies or unrestricted controls to a model or artifact. | Request a read of the second course using the first course's grant. Verify denial. Revoke the grant during an allowed run and verify the next read is denied. |
| C3 | Scoped Blackboard reader. Use Firefox JSWindowActors for page inspection and typed actions within the approved tab. Read posted grade entries, course overall, and source links. Distinguish an empty grade list, a missing overall, and a page that failed to load. | Run each page fixture through the reader. A posted grade of zero remains zero. An absent overall is reported as unavailable. A failed load produces a course error. |

B1 supports the browser entry point. Wire C1 through C2 before exercising C3 with a signed-in session.

### 2. Build and present the answer

| ID | Feature and behavior | Acceptance check |
| --- | --- | --- |
| A2 | Shared artifact builder and renderer. The agent uses the question and the observations to choose a presentation and issue a structured call describing the view, the records it displays, and their sources. The browser validates the definition and source permissions, renders it in a tab, and makes the result available from the request. Keep Blackboard field names in Coursework so other specialists can use the same renderer. | Ask for a visual grade check with two approved course fixtures and one excluded course. Open the resulting artifact. Verify every posted assignment grade and each available overall matches its source, missing values are labeled, and the excluded course contributes no data. Reject an invalid view definition before rendering. |
| A1 | Editable, reusable results. A follow-up request can change the presentation of the current artifact. Store its layout, filters, and cached data in profile-local SQLite so the user can pin and reopen it. Other supported forms in the brief include cited briefs and spreadsheets, with export where appropriate. Spreadsheet editing and export formats need a use case before estimation. | Ask “Show biology as a table.” Verify the same artifact now shows just biology with its source links. For the persistence increment, pin it, restart, and verify the filter and presentation survive. |

The grade artifact demo needs C1–C3 and the creation and display path in A2. It should answer a first-time request using the grades visible today. History, scheduling, pinning, and export can follow once that demo works.

### 3. Keep the active tab usable

| ID | Feature and behavior | Acceptance check |
| --- | --- | --- |
| W1 | Background workspace. Coursework uses ordinary background tabs in a dedicated workspace and the approved account's container. A sign-in request waits for the student to act. | Type a draft in another workspace as a run finishes. Repeat with an expired session. In both cases the selected workspace, tab, input focus, and draft survive. |
| W2 | Progress and task controls. Show which course the specialist is checking and whether it is working, paused, waiting for sign-in, or finished. Let the student pause, stop, or explicitly take over the task tab. | Pause between two reads and verify the next read waits. Take over at sign-in and verify the student controls the tab. Stop a run with work remaining and verify no further actions execute. |

Both features exercise C2 during a real task. W1 and W2 can be built against the two-course fixture while grade reporting is underway.

### 4. Repeat the grade check

| ID | Feature and behavior | Acceptance check |
| --- | --- | --- |
| G1 | Per-course grade history. The first successful check establishes a baseline for that account and course. Compare subsequent reads with its last successful reading. Preserve the last observed overall when Blackboard omits it. | Read an overall of 84%, simulate a load failure, then read 87%. The failed run reports the error. The next comparison shows a gain of 3 percentage points. A successful read for another course does not overwrite that history. |
| G2 | Cited change briefing. When asked what changed, build a grade artifact with newly posted grades first. Follow with each selected course's current overall and change. Link observations to Blackboard. On a first read identify the baseline. If nothing new appeared, say so. Explain a change using an assignment only when Blackboard supports that explanation. | Add one posted grade and change an overall in a different course. Verify the grade appears first and each overall links to its own source. The report shows the unrelated change without assigning a cause. Repeating the check does not announce the same grade again. |

G1 consumes observations from C3. G2 uses G1 to distinguish a new posting from a grade that was already present. If a course fails, the briefing can still report the courses that loaded.

#### Morning delivery

| ID | Feature and behavior | Acceptance check |
| --- | --- | --- |
| J1 | Editable standing job. Save the selected account, course filter, and morning routine. Apply a plain-English correction to the existing job. Check grants again when an edit requests more access. | Say “only show biology,” restart the browser, and run again. Only biology appears and there is still one job. Ask to include a different account or site and verify its data stays unread until approved. |
| J2 | Morning scheduling and catch-up. Run the saved check when the browser is open at the scheduled time. If the browser opens later that morning, deliver the missed briefing in a background tab. Track that morning's delivery across restarts. | Use a controlled clock and disposable profile. Test both an on-time run and a late launch. Reopen again the same morning and verify the existing briefing is available once and the active tab keeps focus. Advance one day and verify a new briefing can arrive. |

J1 reuses C1 and C2. J2 connects the saved job to W1 and G2. Passing J2 with the edited biology filter completes the Coursework scenario in the brief.

### 5. Examples of other requests

The request, approval, artifact builder, and renderer are shared. Each new source needs a reader that understands its records. A connected live view also needs a way to fetch fresh values when the user reopens it.

| ID | Feature and behavior | Acceptance check |
| --- | --- | --- |
| A3 | Connector refresh. Reopen or manually refresh a live view through its approved OAuth connector without a model call. Keep credentials inside the connector. Check grants on every read, including reopen and refresh. Show a refresh failure and preserve the last successful timestamp. | Change a fixture and reopen the view. Verify updated data and zero model calls. Revoke access, then try both refresh paths. Neither may fetch the revoked source. |
| D1 | Example request: “Which of my PRs need attention?” Build a read-only view from approved GitHub sources. Show authored open PRs, review requests, repository names, and CI status for approved repositories. Let the user ask for review requests only and move CI status to the first column. | Approve one of two repository fixtures. Only its rows appear. A missing CI check is distinguishable from a passing one. Edit the dashboard, pin it, restart, and refresh the same view. |
| D2 | Example request: “Show me my Gmail and Outlook messages together.” Read approved Gmail and Outlook accounts into one view. Keep each message associated with its provider and account. The first inbox fields and filters need a decision before estimation. | Approve a fixture account from each provider and verify both appear in the view. Revoke one account and verify the next refresh reads only the remaining account. |

D1 and D2 are examples for testing reuse as more sources become available. D1 has a [worked example](pr-dashboard.md) covering a request, an edit, a pin, and a refresh. D2 still needs a specific inbox question before its fields and filters can be estimated.

The brief requires supervision for actions with external effects, including sending email, submitting forms, and merging PRs. These read-only workflows need no such actions. The remaining v1 exclusions are recorded in the [product scope](BRIEF.md#not-building).

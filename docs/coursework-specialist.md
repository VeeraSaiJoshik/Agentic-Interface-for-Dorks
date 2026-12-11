# First milestone: a specialist that works alongside you

Start Coursework from the browser, choose a signed-in Blackboard account and courses, and ask what changed. The browser owns the account session and checks each requested action. Coursework knows how to interpret grades. Other specialists can use the same task controls and browser actions.

1. **Run once with selected context.** Use two synthetic courses and approve one. Check that Coursework reads only the approved course. Revoke access mid-run and verify the next read is denied.
2. **Keep the active tab usable.** Run the check in a background tab while typing in another workspace. Verify the selected tab, workspace, input focus, and draft survive both completion and a sign-in request. Let the user inspect progress, pause, or explicitly take over.
3. **Report observed changes.** Record a baseline on the first successful read. On a later run, show newly posted grades first and compare each overall with its previous value. Link to the source. If a course fails to load or an overall is unavailable, say so and preserve its last successful reading. Attribute a change to an assignment only when the source supports it.
4. **Edit the standing job in plain English.** Ask “only show biology” and run again. Verify the existing job uses the new filter after a browser restart. An edit that needs another account or site must request that access.
5. **Deliver the morning briefing.** Exercise the routine with a disposable profile and a controlled clock. Make one briefing tab available each morning, including when the browser opens after the scheduled time. Reopening the browser that morning must preserve the existing briefing and the user's active tab.

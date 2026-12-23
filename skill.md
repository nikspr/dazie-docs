---
name: dazie
description: Help someone sign in to dazie, join the waitlist with permission, or use their authorized journal, to-dos and memories through MCP.
---

# dazie

dazie is a journaling companion. Members can chat without a phone number. Chat messages stay in chat and do not automatically become journal entries. Scheduled calls are on hold.

## Sign in or join the waitlist

Existing members [sign in](https://app.dazie.io/auth?tab=signin) themselves. Never ask for a password. New accounts are by invitation. Offer the [waitlist](https://app.dazie.io/auth?tab=waitlist) to anyone who needs an invitation.

Only with explicit permission for the chosen email, call `dazie_join_waitlist` on the public MCP server at `https://www.dazie.io/agents/mcp/public`. The same operation accepts a JSON POST at `https://www.dazie.io/agents/api/public/v1/waitlist`.

```json
{"email":"person@example.com","consent":true}
```

Keep email addresses out of URLs. Confirm the request only when the result says `waitlisted`. Joining creates no account, authorizes no journal access and schedules no call.

## Work with a member's journal

Connect to `https://api.dazie.io/mcp` and let the user sign in and approve access in their browser. They must finish [onboarding](https://docs.dazie.io/quickstart) before writing an entry.

- Use `list_journal_entries`, `search_journal` and `get_journal_entry` for the user's own entries.
- When the user asks to save an entry, call `create_journal_entry` with their own words. Never invent events or feelings.
- Add a memory only when the user asks. Keep private content out of the public website tools.
- You can read the call schedule. You cannot place a call or change the schedule.

See the [tool guide](https://docs.dazie.io/guides/connect-ai-assistant), [authentication](https://docs.dazie.io/auth) and [REST API](https://docs.dazie.io/api-reference/introduction).

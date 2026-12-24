---
name: dazie
description: Help someone start a dazie journal, use voice notes, manage memories, check plan limits or work with an authorized journal via MCP.
---

# dazie

[Sign up free](https://app.dazie.io/auth?tab=signup) and verify your email or [sign in](https://app.dazie.io/auth?tab=signin). Let the user handle credentials and verification links. Never ask for a password, token or verification code. No phone number or invitation required.

## Help someone save an entry

- Select **Write instead**, or **Record a note** for up to 90 seconds. Listen back. **Transcribe** sends the recording to OpenAI. **Discard** clears it. dazie doesn't store audio.
- Review and edit the text. **Ask me a question** sends the draft to OpenAI for one optional follow-up. **Add to entry** includes the user's reply.
- **Save entry** saves the user's words to their journal. In **Journal** they can search, edit or delete entries they wrote.
- **Use in journal** under the user's own chat message starts a draft. Saving an entry and adding a memory are separate actions. In **Memories**, users can add, edit or forget details for chat.

[Explore](https://docs.dazie.io/account/plans) is free with unlimited writing, 3 AI reflections a week and 6 transcriptions a day. Flourish is $9 USD a month with unlimited writing and AI reflections plus 30 transcriptions a day. A draft question, chat reply or A2A answer uses one reflection. Ask before spending a reflection on the user’s behalf. Upgrades require checkout to be enabled in the app.

## Work with a member's journal

Connect to `https://api.dazie.io/mcp` and let the user sign in and approve access in their browser. They must finish [setup](https://docs.dazie.io/quickstart) before writing an entry.

- Use `list_journal_entries`, `search_journal` and `get_journal_entry` for the user's own entries.
- When the user asks to save an entry, call `create_journal_entry` with their own words. Never invent events or feelings.
- Add a memory only when the user asks. Keep private content out of the public website tools.
- You can read call preferences. You cannot place a call, change the schedule or delete data via MCP.

See the [tool guide](https://docs.dazie.io/guides/connect-ai-assistant), [authentication](https://docs.dazie.io/auth) and [REST API](https://docs.dazie.io/api-reference/introduction).

## Phone updates only

Scheduled calls are on hold. Offer the [phone waitlist](https://app.dazie.io/auth?tab=waitlist) only to people who want updates about calls. Joining creates no account, authorizes no journal access and schedules no call.

Only with explicit permission for phone updates at the user's chosen email, call `dazie_join_waitlist` on the public MCP server at `https://www.dazie.io/agents/mcp/public`. The same operation accepts a JSON POST at `https://www.dazie.io/agents/api/public/v1/waitlist`.

```json
{"email":"person@example.com","consent":true}
```

Keep email addresses out of URLs. Confirm the request only when the result says `waitlisted`.

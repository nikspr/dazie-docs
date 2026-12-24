---
name: dazie
description: Help users sign up for dazie, save a voice note or written entry, use chat and memories, understand plans, and access their own journal, to-dos and memories through MCP, REST, the CLI or SDK.
---

# dazie

[Sign up free](https://app.dazie.io/auth?tab=signup), verify your email and [finish setup](https://docs.dazie.io/quickstart). Existing members [sign in](https://app.dazie.io/auth?tab=signin). Let the user handle credentials and email verification. No phone number or invitation required.

- Select **Write instead**, or **Record a note** for up to 90 seconds. Listen back. **Transcribe** sends the recording to OpenAI. **Discard** clears it. dazie doesn't store audio.
- Review and edit the text. **Ask me a question** sends the draft to OpenAI for one optional follow-up. **Add to entry** includes the user's reply.
- **Save entry** saves the user's words to their journal. In **Journal** they can search, edit or delete entries they wrote.
- **Use in journal** under the user's own chat message starts a draft. Saving an entry and adding a memory are separate actions. In **Memories**, users can add, edit or forget details for chat.

[Explore](https://docs.dazie.io/account/plans) is free with unlimited writing, 3 AI reflections a week and 6 transcriptions a day. Flourish is $9 USD a month with unlimited writing and AI reflections plus 30 transcriptions a day. A draft question, chat reply or A2A answer uses one reflection. Ask before spending a reflection on the user’s behalf. Upgrades require checkout to be enabled in the app.

Only access a journal with the user's authorization. Quote it back only to them and save their own words when they ask you to write an entry.

## Pick a surface

| You are | Use |
|---|---|
| An MCP client (Claude Code, Codex, Cursor, VS Code, Claude) | The MCP server `https://api.dazie.io/mcp`. Run `npx dazie mcp add <client>`. |
| In a terminal or a script | The CLI: `npx dazie <command> --json` |
| Writing code | The SDK: `npm install dazie`, then `import { Dazie } from 'dazie'` |
| Anything else that speaks HTTP | REST at `https://api.dazie.io/v1`, spec at `https://api.dazie.io/v1/openapi.json` |

All four act as one signed-in user and see only that user's data.

## Set up

1. Have the user open their journal and complete setup. The optional [phone waitlist](https://app.dazie.io/auth?tab=waitlist) is for updates about scheduled calls only. Calls are on hold. Only with explicit permission for these updates at the user's chosen email, call `dazie_join_waitlist` on https://www.dazie.io/agents/mcp/public with `{"email":"person@example.com","consent":true}`. A waitlist request cannot create an account or authorize journal access.
2. Sign in: `npx dazie login`. It opens the browser, the user approves, and the token is saved to `~/.config/dazie/credentials.json`. The user has to click; tell them a browser tab is waiting. For CI, use a securely provisioned `DAZIE_TOKEN`. Never ask the user to paste a token into chat.
3. Check: `npx dazie whoami --json` returns `onboarded: true`.

For MCP clients, `npx dazie mcp add claude-code` (or `codex`, `cursor`, `vscode`, `windsurf`) registers the server. The client then runs the same browser sign-in the first time it connects. The first request can take up to a minute while the server wakes up; retry once on a timeout.

## CLI

```sh
npx dazie journal list --limit 10 --json
npx dazie journal list --since 2026-10-01 --query "sister" --json
npx dazie journal get 42 --json                # add --transcript for the call transcript
echo "Long walk, felt lighter after." | npx dazie journal write --title "Sunday walk" --mood calm --tag walk
npx dazie todos list --status open --json
npx dazie todos add "Call Sam back" --due 2026-11-02
npx dazie todos done 7                          # or: drop 7, reopen 7
npx dazie memories list --type goals --json
npx dazie memories add relationships "Sam is my sister"
npx dazie schedule --json
```

Output is JSON when piped or with `--json`. Errors go to stderr as `{"error":{"code","message"}}`. Exit code 2 means not signed in; 1 is any other error.

## SDK

```ts
import { Dazie } from 'dazie';

const dazie = new Dazie({ token: process.env.DAZIE_TOKEN });
const { entries } = await dazie.journal.list({ since: '2026-10-01', limit: 20 });
const entry = await dazie.journal.get(entries[0].id);
await dazie.journal.create({ title: 'Sunday walk', content: 'Long walk, felt lighter after.', mood: 'calm' });
await dazie.todos.add({ text: 'Call Sam back', dueDate: '2026-11-02' });
await dazie.todos.update(7, { status: 'done' });
await dazie.memories.add({ type: 'relationships', content: 'Sam is my sister' });
```

Failures throw `DazieError` with `code`: `unauthorized`, `invalid_request`, `not_found`, `onboarding_required`, `network_error` or `internal_error`.

## Rules

- Write journal entries in the user's own words. Never invent feelings, events or moods they did not share.
- Add a memory only when the user asks dazie to remember something.
- These tools cannot delete data, place a call or change the account or schedule. Users can delete their own written entries and forget memories in the app.
- Dates are `YYYY-MM-DD`. Memory types: `emotional_state`, `goals`, `relationships`, `insights`, `patterns`, `preferences`. To-do statuses: `open`, `done`, `dropped`.

[Docs](https://docs.dazie.io) · [API](https://docs.dazie.io/api-reference/introduction) · [Authentication](https://docs.dazie.io/auth)

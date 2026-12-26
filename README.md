# AI Debate Tool

Portfolio project 01 for **Alonzo builds**. This first cut is a local, no-cost comparison demo based on the [GPT and Claude workspace build plan](https://chatgpt.com/space/page_b8ef9477e87c8191912ec416d5a08380).

## Run locally

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Use the supplied bakery prompt or write your own. Compare shows two clearly labeled **sample** responses. Copy, Save and Continue are interactive. Saved answers survive a refresh in the same browser.

## What this milestone proves

- One prompt produces two independent answer panels.
- Either answer can be copied, saved and used as the parent of a follow-up. Previous comparison pairs remain in local history.
- The layout stacks on narrow screens.
- The demo states that it makes no provider calls and costs $0.

## Current limits

The sample responses are written for the bakery prompt. A custom prompt is recorded on each result, but the sample body is unchanged. Follow-ups use a generic example revision. This is a UI and interaction prototype, not an AI integration. Local storage is tied to the browser and has no sign-in or cross-device sync.

## Backend foundation

The database migration in `supabase/migrations` creates private conversations and branching messages with account-level row access policies. It is applied to the dedicated [AI Debate Tool Supabase project](https://supabase.com/dashboard/project/chffklvmtkimkfibhkqb). The `/login` page supports email/password sign-in. `/workspace` reads the signed-in user's conversations. `GET` and `POST /api/conversations` require a verified user session and use that user's database permissions.

Copy `.env.example` to `.env.local` and set the dedicated project's URL and publishable key. Never put a secret or service-role key in a `NEXT_PUBLIC_` variable. The demo at `/` still works without Supabase configuration.

## Hosted provider connections

The authenticated workspace now lets each user connect their own OpenAI and Claude **API** accounts by entering one key for each provider. The app validates each key with the provider's models endpoint and encrypts it with AES-256-GCM before storing it in the user-owned `provider_connections` table. The encryption key stays in the server-only `CREDENTIAL_ENCRYPTION_KEY` environment variable. Never add it to a `NEXT_PUBLIC_` variable or commit it. Keep the same encryption key across deployments; rotating it requires re-encrypting existing credentials or asking users to reconnect.

Apply `supabase/migrations/20261226012940_hosted_debates.sql` to the dedicated Supabase project and set `CREDENTIAL_ENCRYPTION_KEY` to a random base64-encoded 32-byte value. The hosted app needs the two existing Supabase public environment variables as well. No provider API key belongs in Vercel project environment variables: each user supplies and pays for their own.

The `/api/debates` route creates a comparison run, returns immediately, then asks GPT and Claude independently using the user's saved keys. The browser polls the run while it is pending. Each provider can succeed or fail independently. A follow-up includes the three most recent comparison rounds as context. The first hosted version uses Vercel's `after()` within a 120-second function timeout; it is suitable for short comparisons, but it is not a durable job queue. Add a queue/worker before promising long-running agent tasks or automatic retries. ChatGPT and Claude chat subscriptions do not cover ordinary API calls.

Default models are `gpt-6.2-sol` and `claude-sonnet-5-5`; both are billed by the providers to the connected API accounts. Users should set spending limits with each provider. Claude Platform OAuth Linked billing could eventually replace the Claude key form for eligible API organizations, after Anthropic app registration and review. A comparable one-click hosted OpenAI connection is not assumed here.

## Video record

Show the original Upwork-style need in your own words, the first screen sketch, the sample comparison, the moment you question one answer's capacity assumption, and the saved follow-up. Describe the difference between the working demo and the next real-model milestone. Avoid displaying a client's name, private post details or credentials without permission.

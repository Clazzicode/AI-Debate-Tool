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

## Next build session

Add a Next.js server route that accepts one prompt, invokes the GPT and Claude Dify workflows independently, and returns each result and usage separately. Keep Dify keys in server environment variables. Show partial results if one provider fails. Only then add the cost ledger described in the plan.

## Video record

Show the original Upwork-style need in your own words, the first screen sketch, the sample comparison, the moment you question one answer's capacity assumption, and the saved follow-up. Describe the difference between the working demo and the next real-model milestone. Avoid displaying a client's name, private post details or credentials without permission.

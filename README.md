# PolyDict V2 – Multilingual Dictionary & Learning App

PolyDict supports English, French, Spanish, Twi and Ewe word lookup, translations, AI-assisted explanations, pronunciation, quizzes and PWA installation.

## What's new in this update

- **Multilingual search:** English, French and Spanish words use language-specific dictionary endpoints. Curated Twi/Ewe entries are searchable as headwords (including diacritics), and exact headwords take precedence over translation aliases.
- **No false dictionary claims:** When a word has no verified entry, the app displays an explicitly unverified lookup and allows an AI-assisted explanation. AI is instructed to state uncertainty and not invent dialect, cultural or etymological facts.
- **Feedback:** Support form for corrections, new words, bugs and suggestions. Submissions are validated and stored in Neon when configured; Resend sends notifications to `vifapromise@gmail.com`.
- **Accounts:** Better Auth email/password registration and login, email verification, password reset and Google OAuth.
- **Neon PostgreSQL:** Drizzle schema and initial SQL migration for accounts, sessions, linked accounts, verification tokens, feedback, saved words, search history and learning activity.
- **Cloud sync:** After sign-in, local favorites, recent searches and learning dates are merged with account cloud data.
- Existing quiz, theme and PWA features are retained.

## Local setup

Use Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

> This source bundle does not include `node_modules`, secrets or a generated lockfile. Run `npm install` to resolve dependencies and create a fresh `package-lock.json` for your environment.

## Environment variables

Copy `.env.example` to `.env.local` and configure:

| Variable | Required for | Notes |
|---|---|---|
| `DATABASE_URL` | Neon, auth, cloud sync, feedback | Neon PostgreSQL connection string with SSL |
| `BETTER_AUTH_SECRET` | Authentication | Long random secret (at least 32 characters) |
| `BETTER_AUTH_URL` | Authentication | Local or canonical production URL |
| `NEXT_PUBLIC_APP_URL` | Auth client | Same origin as deployed app |
| `BETTER_AUTH_TRUSTED_ORIGINS` | Auth redirects | Comma-separated origins |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google sign-in | OAuth 2.0 Web application credentials |
| `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` | Google sign-in button | Set to `true` after OAuth credentials and callback URLs are configured |
| `RESEND_API_KEY` | Verification/reset/feedback email | Resend API key |
| `EMAIL_FROM` | Email sender | Must use a verified Resend domain in production |
| `FEEDBACK_NOTIFICATION_EMAIL` | Feedback notifications | Defaults to `vifapromise@gmail.com` |
| `GEMINI_API_KEY` | AI explanations/chat | Server-side only; never prefix with `NEXT_PUBLIC_` |

Generate an auth secret with `openssl rand -base64 48`.

## Neon database setup

1. Create a PostgreSQL project at [Neon](https://neon.tech/).
2. Copy its connection string into `DATABASE_URL`.
3. Run `drizzle/0001_initial.sql` in the Neon SQL Editor.

Alternatively, after installing dependencies and setting `DATABASE_URL`, use `npm run db:push`. Back up any existing database before applying schema changes.

## Google OAuth setup

1. In Google Cloud Console, configure the OAuth consent screen.
2. Create an OAuth Client ID with application type **Web application**.
3. Add authorized JavaScript origins: `http://localhost:3000` and your production domain.
4. Add authorized redirect URIs: `http://localhost:3000/api/auth/callback/google` and `https://YOUR_DOMAIN/api/auth/callback/google`.
5. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

Google sign-in is only enabled when both credentials are present.

## Resend email setup

1. Create a Resend account and API key.
2. Verify a domain you control and configure its DNS records.
3. Set `RESEND_API_KEY` and `EMAIL_FROM`, e.g. `PolyDict <no-reply@yourdomain.com>`.
4. Keep `FEEDBACK_NOTIFICATION_EMAIL=vifapromise@gmail.com`.

Resend's test sender may restrict recipients. Production email should use a verified sender domain. Email verification and password reset require Resend to be configured.

## Dictionary coverage notes

- English, French and Spanish lookups use the multilingual Wiktionary definition endpoint through the same-origin `/api/dictionary` backend route. The selected language section is used; an unaccented spelling can trigger a Wiktionary title search (for example, `etudiant` may resolve to `étudiant`).
- Twi and Ewe use the bundled curated dataset first; upstream Wiktionary entries are attempted for unknown words. If no verified entry exists, the app shows an explicitly unverified result so AI explanation is available.
- MyMemory translation requests are also proxied through `/api/dictionary` so the browser does not call external dictionary/translation providers directly. Translation remains limited to English/French/Spanish pairs.
- AI explanations are not a substitute for a trusted native-speaker dictionary. Twi/Ewe content should be reviewed by fluent speakers, especially dialect-sensitive terms and examples.
- Speech synthesis depends on voices installed by the user's browser/device; Twi and Ewe voices may not be available on every device.

## Authentication and cloud data

- Registration requires email verification.
- Password reset uses the email link flow.
- Google OAuth requires credentials and callback URLs above.
- On sign-in, local favorites/history/learning dates are merged with cloud data. Signing out does not delete local browser data.
- Account sync endpoints require an authenticated Better Auth session.

## Feedback delivery

Feedback is accepted at `POST /api/feedback`. It is stored in the Neon `feedback` table before an email notification is attempted. If Resend is unavailable, the API response indicates email notification is not configured; configure Resend before relying on email delivery.

## Build and checks

```bash
npm run lint
npx tsc --noEmit
npm run build
```

The archive is not connected to your live Neon, Google OAuth, Resend or Gemini accounts. Those integrations need your credentials and a real deployment test.


## Dictionary providers and attribution

PolyDict checks its curated local dictionary first, then queries the multilingual Wiktionary definition endpoint from the server. The API returns definitions grouped by language; PolyDict selects only the learner's chosen source-language section. If the exact spelling has no entry, the backend searches Wiktionary for alternate page titles before returning an unverified result. Browser requests use the same-origin `/api/dictionary` route, avoiding cross-origin dictionary API calls.

Wiktionary-derived data is licensed under CC BY-SA 4.0. PolyDict displays attribution with verified results; retain attribution and share-alike notices when reusing or redistributing adapted dictionary content. See [Wiktionary REST API documentation](https://en.wiktionary.org/api/rest_v1/) and [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Production authentication URL

Set `BETTER_AUTH_URL` to the canonical HTTPS origin (for example `https://polydict2.vercel.app`) in Vercel. The browser auth client uses the current page origin, so preview deployments follow their own HTTPS host automatically. After changing environment variables, redeploy the project.

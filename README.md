# Islamic Learning Hub — Telegram Mini App starter

A mobile-first Arabic + Afaan Oromoo Islamic learning web app designed to run in a browser and inside Telegram.

## Included in this first version

- Dark Islamic visual design, responsive on mobile and desktop
- Arabic / Afaan Oromoo language toggle
- Quran and Tajweed sample lessons
- Sample Islamic library with search, category filters and bookmarks
- Five-question interactive knowledge quiz with score tracking
- Arabic vocabulary cards with Afaan Oromoo meanings
- Daily dhikr counter (0–33)
- Student profile and locally saved progress
- Cloudflare D1 database for student records and cross-device learning progress
- Server-side Telegram Mini App `initData` HMAC verification in Pages Functions
- Telegram Mini Apps JavaScript SDK initialization

## Run locally

This is a static website. You can open `index.html` in a browser, or run a local server:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Deploy to Cloudflare Pages

1. In Cloudflare Dashboard, open **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select this repository.
3. Framework preset: **None**.
4. Build command: leave blank.
5. Build output directory: `/` (repository root).
6. Deploy. Copy the HTTPS `pages.dev` URL.

## Connect to Telegram

1. Create a bot with [@BotFather](https://t.me/BotFather) using `/newbot`.
2. In BotFather, use `/mybots`, choose your bot, then configure its Mini App / Main App URL (menu-button configuration is also available).
3. Set the HTTPS Cloudflare Pages URL.
4. Open the bot in Telegram and test the app.

## Configure the AI Study Assistant

The AI chat endpoint is `functions/api/ask.js`. It verifies Telegram Mini App `initData` on the server and calls Cloudflare Workers AI. The browser never receives an AI provider key or the Telegram bot token.

Enable the model binding once in Cloudflare:

1. Open **Workers & Pages** → **islamic-learning-hub** → **Settings**.
2. Select the **Production** environment, then **Bindings** → **Add** → **Workers AI**.
3. Set the variable name to exactly `AI`.
4. Save and redeploy. If you also use preview deployments, add the same binding to **Preview**.
5. Open the Mini App inside Telegram and choose **AI Study Assistant**.

The current assistant uses `@cf/meta/llama-3.1-8b-instruct`. Workers AI usage may be subject to Cloudflare account limits and charges. If the binding is absent, the API returns a setup message rather than pretending the assistant is working.

The assistant is an educational aid, not a source of fatwas. It is instructed not to invent Qur’an or Hadith citations and to refer personal religious rulings to qualified scholars. Review generated answers before relying on them.

## Live Chat

Live Chat is implemented in `functions/api/chat.js` and uses the existing D1 `DB` binding and Telegram Mini App signature verification. It includes public subject rooms, a student lounge, a teacher question room, private messages by Telegram username, message reporting, and basic per-user rate limits. The browser refreshes messages every four seconds while the chat is open; this first release uses polling rather than WebSockets.

### Activate teacher accounts

Add a Cloudflare Pages production environment variable named `TEACHER_TELEGRAM_IDS`. Its value is a comma-separated list of Telegram numeric user IDs for trusted teachers, for example `123456789,987654321`. Never use usernames as an authorization list and never publish this value in GitHub. Add the same variable to Preview if you use preview deployments.

Students can send questions in **Ask a Teacher** even before teacher IDs are configured. For private messaging, the recipient must have opened the Mini App and visited Live Chat at least once so their Telegram username is registered.

Messages are plain text, limited to 1,200 characters, and rate-limited. Users can report group messages. This is a starter community feature: assign trusted moderators and publish community rules before inviting a large public audience. Teacher identities must be verified by the platform owner.

## Configure secure cloud progress

The backend is in `functions/api/progress.js`; the D1 schema is in `migrations/0001_student_progress.sql`. The Pages project uses a D1 binding named `DB`.

Before cloud sync can authenticate Telegram students, add this secret in Cloudflare:

1. Open **Workers & Pages** → **islamic-learning-hub**.
2. Open **Settings** → **Variables and Secrets** (or **Bindings**, depending on the dashboard layout).
3. Add a secret named `TELEGRAM_BOT_TOKEN`.
4. Paste the bot token from BotFather into the secret value. Never put it in GitHub or browser code.
5. Save and redeploy the production project.

The API validates the raw Telegram Mini App `initData` signature on the server and rejects expired or invalid data. The browser's `initDataUnsafe` is used only for the display name, never as proof of identity. Progress is cached locally for a responsive experience and synchronized to D1 when Telegram verification succeeds.

- Keep the bot token private. If it is ever exposed, revoke it through BotFather and replace the Cloudflare secret.
- Do not collect payment or sensitive personal information until a separate security review is complete.
- Library entries and lesson text are starter samples. Add verified religious content, qualified review, and properly licensed books/audio before public release.
- Arabic quiz content and translations are starter educational content; review wording and religious accuracy with qualified teachers before publishing.
- Google Fonts are loaded from the internet. For fully offline use, bundle appropriately licensed font files locally.


## Hosting

Cloudflare Pages project: `islamic-learning-hub` (connected to this GitHub repository, production branch `main`).

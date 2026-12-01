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

## Security and production notes

- The bot token is not used by this frontend. Never place a bot token in browser JavaScript.
- This starter does not yet authenticate Telegram users on a backend. `initDataUnsafe` is used only to display a first name if Telegram supplies it. Do not trust it for authorization or account security.
- Before adding accounts, payments, private student records, or cross-device synchronization, implement backend verification of Telegram `initData` using the official Telegram validation procedure.
- Current progress uses browser `localStorage`; it stays on the current browser/device and can be cleared by the user.
- Library entries and lesson text are starter samples. Add verified religious content, qualified review, and properly licensed books/audio before public release.
- Arabic quiz content and translations are starter educational content; review wording and religious accuracy with qualified teachers before publishing.
- Google Fonts are loaded from the internet. For fully offline use, bundle appropriately licensed font files locally.


## Hosting

Cloudflare Pages project: `islamic-learning-hub` (connected to this GitHub repository, production branch `main`).

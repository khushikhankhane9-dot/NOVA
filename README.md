# Nova

**Live app:** https://khushikhankhane9-dot.github.io/NOVA/

![Nova logo](icon-192.png)

A student hub with a built-in assistant called KIRA: tasks, calendar, reminders, projects, study timer, flashcards, roadmaps, notes, goals, analytics, custom themes, and the KIRA chatbot. Plain HTML, CSS and JavaScript, with Supabase for accounts and data.

## Try it

Open `index.html` in a browser. With no keys set, the login page offers Quick start: enter a name and it opens with sample data, saved in that browser only. Email login and sign-up switch on once Supabase is connected.

## Turn on accounts and cloud saving

1. Create a free project at https://supabase.com.
2. In the project, open **SQL Editor**, paste all of `schema.sql`, and run it.
3. Copy the project URL and the **publishable** key from the project's API settings into `config.js`.
4. In the **Authentication** URL settings, set the Site URL to your website's address and add the same address to the redirect list. Confirmation and password-reset emails link back to it.
5. Open the site and create an account.

While testing on your computer, serve the folder instead of double-clicking the file, because the email links need a web address:

```
python -m http.server 5500
```

Then open http://localhost:5500 and add that address to the redirect list too.

The publishable key is meant to be public. The rules in `schema.sql` are what keep each person's data private. Never put a secret or `service_role` key in this project.

## Turn on KIRA (the chatbot)

Do this after accounts work. The chatbot runs as a Supabase Edge Function, so your AI key is never visible in the browser.

1. Create a Gemini API key in Google AI Studio (https://aistudio.google.com).
2. In Supabase, open **Edge Functions > Secrets** and add `GEMINI_API_KEY` with that key.
3. Create an Edge Function named exactly `khushi-ai`, paste in `index.ts`, and deploy it (deploy it again if you set it up before). Leave JWT verification on.
4. Log in to your site and send a message.

It uses `gemini-3.5-flash-lite`. To change the model, add a secret named `GEMINI_MODEL`. The free tier has request limits, and Google may use free-tier messages to improve its products, so don't send anything private.

Each message also sends the assistant your name, task and event titles with dates, habit, goal, project and reminder names, roadmap progress and study minutes, so it can plan with you. The text of a note is sent only when you press Summarise, Quiz me or Make flashcards.

## Updating from an earlier version

Replace the files, keep your own `config.js`, and run `schema.sql` again. It adds the new tables and keeps your data.

## Put it online

Upload the folder to a GitHub repository. Then either turn on GitHub Pages for it, or import it into Vercel as a static site with no build command.

## Install it as an app

Once the site is online at an https address, open it and use **Install app** in the menu. On iPhone, use Share > Add to Home Screen. Opening `index.html` by double-clicking can't install, because browsers need a web address. Nova needs the internet to load your account's data.

## Files

| File | What it does |
|---|---|
| `index.html` | Login screen, sidebar and page area |
| `style.css` | All styling; colours are at the top |
| `config.js` | Your Supabase URL and key |
| `store.js` | Loading and saving, sample data, date helpers |
| `ui.js` | Icons, pop-up form, messages |
| `dashboard.js`, `tasks.js`, `calendar.js`, `study.js`, `sky.js`, `roadmap.js`, `notes.js`, `habits.js` | One file per page |
| `theme.js` | Ready-made and custom themes |
| `planner.js` | Plan my day, revision plans, quick-add text like "viva tomorrow 5pm" |
| `chat.js` | KIRA chat |
| `fx-live.js` | KIRA's face, pointer effects, counting numbers, clickable scene |
| `warp.js` | The star field on the login page |
| `fx.js` | Animations that need code: star bursts, page entrances, theme spread |
| `scene.js`, `sound.js` | The dashboard scene and tree, study sounds and star music |
| `reminders.js`, `projects.js`, `goals.js`, `cards.js`, `analytics.js`, `search.js` | Reminders and bell, work space, goals and letters, flashcards, analytics and weekly story, Ctrl+K search |
| `index.ts` | The server side of the chatbot |
| `app.js` | Page switching, clicks, login |
| `schema.sql` | Tables and security rules |

## Add another module

1. Write a file such as `goals.js` with an object that has a `render()` method, like the other pages.
2. Add its `<script>` tag in `index.html`, before `app.js`.
3. Add one line to `PAGES` in `app.js`.
4. If it saves data, add a table and its security rule to `schema.sql`, add its name to `TABLES` in `store.js`.

## Good to know

- Each person gets 30 KIRA messages a day. Change the number in `schema.sql`.
- Finishing a repeating task keeps a completed copy and moves the task to its next date.
- On a phone, hold a task for a moment to drag it.
- Reminders and alerts appear while the site is open in a tab. Alerts when it is closed need a server-side sender, which is not built yet.
- Sealed letters are hidden by the app until their date. They are not encrypted.
- All sounds are generated in the browser, so there are no audio files or licences.

- Animations follow the device's "reduce motion" setting and can be switched off in Settings.
- The saved-data keys, the `KHUSHI_CONFIG` name and the `khushi-ai` function keep their old names, so nothing you already set up breaks.

## Not built yet

Reminders when the site is closed, team projects and a resource library.

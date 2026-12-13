<p align="center"><img src="docs/images/banner.png" alt="Crystal OS" width="100%"></p>

![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-06B6D4?logo=tailwindcss&logoColor=white)
![Tests](https://img.shields.io/badge/tests-1929%20passing-brightgreen)
![Version](https://img.shields.io/badge/version-0.21.15-6366F1)
![License](https://img.shields.io/badge/License-MIT-green)

> A personal productivity dashboard built with React, TypeScript, your Google Calendar, and your Obsidian vault. Your data stays on your device. Tasks, calendar, finances, weather, a Pomodoro timer, and a searchable read/write view of your notes — all behind one glassmorphic interface and one command palette.

<p align="center"><img src="docs/images/crystal-os-tour.gif" alt="A tour of Crystal OS: The Pulse, The Engine, The Horizon, The Orbit, The Vault, The Ledger, The Courier, The Atmosphere, The Observatory (courses, topics and a review card), The Archive, The Portal and Settings" width="840"></p>

Current release: **v0.21.15** — see [CHANGELOG.md](CHANGELOG.md) for release history.

[Features](#-features) • [Install](#-install-windows) • [Quick Start](#-quick-start) • [Customization](#-customization) • [Deployment](#-deployment) • [License](#-license)

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| **🪐 The Orbit** | Weekly, monthly and yearly reviews, between Home and the Engine. A Weekly/Monthly/Yearly switch shows the latest finished period (ready Sunday at 6 PM, or 6 PM on the month's or year's last day) with arrows to browse back: tasks completed and added (counts and names, the first five then **+N more**), Pomodoro focus total and per-day (and per-week) averages with a bar per day (per month for a year) and a donut of focus by task (a slice per linked task, the rest as **Other**, unlinked time as **No task**; hover for time, share and sessions), an **Estimates vs actual** card comparing each completed task's time estimate with the Pomodoro focus logged to it (since its last completion, for repeats) and showing the average over- or under-run per category, in minutes and percent (tasks with no estimate or no focus are left out; the exported note gets the same table), income and spending against the last period, the next period's calendar events and tasks as a mini agenda (by day, by week for a month, or by month for a year), new vault notes, and a trend list against the last period and the 4-week, 3-month or 2-year average. **Habits**: the Today card has a chip per habit to tick off today, a streak on hover, and a grid of this week (or this month, with the Monthly switch) lit by how many were done each day; the gear opens a manager to add, rename, recolour, reorder, set a reminder time for and remove them. Each review gets a Habits card (days done, rate, longest streak and streak at the end per habit, plus an optional note) and a habit completion trend. Pick an optional reflection prompt, add a note, and **Export to vault** writes `Reviews/Weekly/2026-W40.md`, `Reviews/Monthly/2026-10.md` or `Reviews/Yearly/2026.md`, asking before overwriting. A dot on the nav icon and a chip on Home mark a review you have not opened yet, and a toast announces it once when it becomes ready (or on the next launch), with **Open** to go straight to it; **Settings → The Orbit → Auto-export reviews** writes each one, yearly included, when it is ready. The year loads its history (three years) only the first time Yearly is picked, and until 6 PM on December 31 the running year can be browsed as "so far". The Today card is also a journal: a note box per habit, a **Trading notes** box when The Ledger is installed, and a gear to rename the five moods and choose the tags. Unsaved entries are kept on the device, and **Settings → The Orbit → Auto-save daily note** writes them to that day's note at midnight or on the next launch. A **Mood** card on weekly and monthly reviews pairs the moods you log in Today with habits done and focus minutes per day, and shows a correlation label (for example "moderate positive", or "not enough days" under five days with a mood) and the average mood on lighter against heavier days. While a review loads (on opening the page, switching Weekly, Monthly or Yearly, or browsing periods), a shimmer skeleton of its cards stands in until all its data is in, and the Mood card shows skeleton bars while it reads daily notes. **Keyboard shortcuts**: `V` cycles Weekly, Monthly and Yearly. Its own pale black hole backdrop and ice-and-lavender liquid glass, also on the Home greeting card, which opens it |
| **📋 Tasks** | Full CRUD task management with categories, due dates, priorities, and completion tracking. Repeats every N days, weekly on chosen weekdays, monthly on the start date's day, or N days after you complete it (for chores that slide). Overdue tasks get their own group at the top of the list with a one-click **Today** reschedule. Each task can carry a time estimate (15m, 30m, 1h, 2h, 4h or any number of minutes), shown on its card, and a **Fits today?** bar at the top of the page weighs today's open estimates against the free time left in your work day, minus timed events in your Horizon calendar. See [Time estimates and capacity](#-time-estimates-and-capacity). Tasks also carry notes and subtasks: a checklist on the task, and other tasks nested under it, with a **+N subtasks** count on the card. See [Notes and subtasks](#-notes-and-subtasks). Any open task can be snoozed until a later date or to Someday, and stays out of the way until it wakes. See [Snoozing tasks](#-snoozing-tasks). A **Sort & Filter** button next to Categories sorts List and Board (due date, start date, priority, estimate, name, created) and filters them by name, category, priority, estimate, due date and status. See [Sorting and filtering](#-sorting-and-filtering). Changing the sort or a filter fades the list out and back in (instantly in performance mode). The Engine page has its own red black hole backdrop and ember palette, matching the Horizon's look. Switching between List and Board fades one view out and the other in (instantly in performance mode). The Board has a column for every category (empty ones too), plus Overdue and Done, and a row for each priority (Urgent, High, Medium, Low). Each cell shows its first three cards, with a **… N more** button that expands the rest (**Show less** folds them again). Overdue and Done start folded: their cards are hidden, each cell shows an **N hidden** line, and clicking the column header (or that line) opens the column, and clicking the header again folds it. A folded column still takes drops. Drag a card to another cell to change its category and priority, onto Done to complete it at that row's priority, or from Done to a category to reopen it. Overdue takes only its own cards, to change their priority. While dragging, the target cell gets a dashed outline and its column header and row label light up. The columns scroll sideways while the Pomodoro panel stays pinned on the right. Each Board card starts folded to its checkbox and name; the chevron (or the name) expands it, and folding it again also closes its details. An expanded card stacks its details one per line so narrow columns stay readable (notes, dates, priority and category, estimate and repeat, then a **Details** line that expands the checklist and subtasks), with the actions in a footer row along the bottom. Ticking a task plays a short animation first: the checkbox pops, the check mark draws in and the name is struck through, then the card dims and moves (a List card collapses away and the cards below slide up; a Board card flies to Done when Done is open). A second click during the pause cancels it. Unticking plays it in reverse. Instant in performance mode or with the OS reduced-motion setting. Deleting, completing or rescheduling a task (the **Today** button, moving every overdue task to today, snoozing or unsnoozing, a Board drag to another column, or changing its dates in the edit form) shows a toast with an **Undo** button for 5 s that puts it back as it was |
| **📅 The Horizon** | Google Calendar, live: month, week, day and agenda views (week and day are hour grids: overlapping events sit side by side, a line marks now, clicking an empty slot creates an event at that half hour, paging slides the grid in from the side, and a timed single-day event can be dragged to another time or day, snapping to the nearest 10 minutes, with a dashed outline and the new times where it will land, moving there as soon as you let go, and an **Undo** toast; a tray above the grid lists your open tasks, and dragging one onto the grid time-blocks it as an event named after the task, as long as its estimate (30 minutes without one), snapped to 10 minutes with the same dashed outline), create/edit/delete events (delete confirmed, and both an edit and a delete can be undone from the toast for 5 s), all-day and recurring events (including every N hours), a calendar picker whose **All calendars** entry (the default) shows every calendar of every signed-in Google account together, more than one Google account (the person-plus button adds one), up to 15 dots per day in the month grid, events in the calendar's colour and open Engine tasks in a priority colour (red, orange, yellow, grey), ordered together by time. The dots cascade in when the page opens, and paging months fades and slides the whole grid, with the neighbouring months prefetched so their dots come along. The page has its own black hole backdrop and blue palette (see [The Horizon](#-the-horizon-google-calendar-integration)) |
| **🏠 Home widgets** | A 3×3 grid: the greeting and clock (on The Orbit's black hole, with this week's tasks done and focus time; opens The Orbit), weather (with a one-line nudge such as "Rain from 4 PM, take an umbrella"), and a Vault card (this month's net, in/out, top spend); the Engine (top 3 open tasks with quick-complete and add, a free-time bar with today's planned work and a nudge toward the next task ("Want to start Write report?"), or once today is clear the next 14 days' tasks, highest priority first, with a nudge to get a head start on one), today's calendar events, the Archive, and The Ledger (this month's realized P/L, win rate, open positions and your last trade); then Nebula, Portal and Terminal boxes. The weather, Engine, Horizon, Archive, Nebula, Portal and Terminal boxes are each themed like their page (a small Living Sky with your Atmosphere settings, the Engine's red black hole, the Horizon's black hole, the Archive's violet black hole, your Nebula palette, the Portal's warm black hole). Every card opens its page; each loading widget has its own shimmer skeleton. Drag a widget by its box to move it; **Edit layout** resizes (1–3 columns), hides, shows and resets them, saved per device. The whole page sits on a white-gold black hole in deep navy, with a navy-and-gold sidebar, a white-gold Crystal logo and a matching search bar (Alt+Shift+Space on desktop, Ctrl+K on the web); the cards keep their own looks. **Settings → Backgrounds** swaps the Home, Settings, Horizon, Engine, Orbit, Portal and Archive images for your own and sets their blur and opacity |
| **💰 Financials** | The Vault: transactions, categories with monthly budgets, recurring items, accounts with transfers and net worth, savings goals, bank CSV import, category rules, receipts, purchases, card alerts, Interac e-Transfers (sent as expenses, received as income), bank withdrawal alerts, PayPal payouts and bills picked up from your mail, a **Sync** button that scans the past year of Gmail for card purchases, e-Transfers, withdrawals and PayPal payouts, and credit card payment reminders (mark an account as a credit card with a payment due day) |
| **📈 The Ledger** | A trade journal built from your Wealthsimple order emails. Every time you open The Ledger or The Courier it reads new fill, partial-fill, cancel, expiry and rejection emails (and CAD/USD conversions) from your connected Gmail, and rebuilds your stock and option trades with **average-cost** P/L in $ and %. An **All / USD / CAD** switch shows everything in US$ (CAD converted at the average rate of your conversion emails) or one currency; filters narrow by account (TFSA, non-registered, …), stocks or options, period and tag, and a search box matches words (name, ticker, account, notes, tags, grade, dates) and typed filters such as `grade>B`, `rules:yes`, `date:11/05/2026-12/09/2026`, `pl:>20%`, `held:>30`, `tag:`, `account:`, `ticker:`, `type:option` and `status:win` (the **?** beside it lists them). Stats (realized P/L, win rate, profit factor, average win and loss, best and worst, average hold), a cumulative P/L chart, P/L by ticker and a daily P/L calendar sit above **Closed**, **Open**, **Orders**, **Tags** and **FX** lists. Options left open past expiry close as expired at 0, partial fills are de-duplicated, a sale with no buy in your email history is flagged with **Add the missing buy**, and possible superficial losses and the estimated 1.5% FX fee are marked as estimates. Each trade has a journal: a plan (thesis, target, stop), a review (reflection, followed my rules, grade A–F) and tags, also addable when you add a trade by hand; the Tags list shows which habits make or lose money. A **Not taken** tab logs skipped signals and gut calls you did not trade, with their would-be P/L, kept out of your real numbers. Below the summary, the page shows results in R or dollars (**Settings → The Ledger**), drawdowns, rule adherence, trades after a loss, slippage and MAE/MFE, breakdowns by setup, hour, weekday and event day, fees and FX, open exposure by ticker and sector, and a buy-and-hold benchmark, as tiles above the charts and same-height cards below them. With an AI provider picked in **Settings → The Ledger** (off by default), each trade can get AI feedback saved to its journal, and **Analyze my journal** in the stats cards looks for patterns across your trades. Trades can be added, edited, hidden or imported from a Wealthsimple CSV. Unrealized P/L is not tracked (it needs live prices). Data stays on your machine in `trades.json` |
| **📶 Offline saves** | Task and transaction changes made while the local API is unreachable are kept in the browser's storage and replayed in order once it answers again (on reconnect, every 30 s, and at the next start), instead of failing the save. See [Offline queue](#-offline-queue) |
| **🌤️ Weather** | Current conditions + 7-day forecast for any of ~840 Canadian locations (searchable city picker, or **Use my location** for the nearest one), the Air Quality Health Index from the nearest station with its 24 h peak, the UV index with advice, and how much daylight is left, over a Living Sky backdrop that follows the time of day and the weather (see [The Atmosphere](#-the-atmosphere-living-sky)) |
| **📖 The Archive** | Browse, search, read and edit your Obsidian vault in-app — frontmatter, tags, wikilinks, GFM markdown, a **Connections** section under each note (the notes it links to, the notes that link back, and the notes sharing one of its tags or categories, each one click away), and a CodeMirror markdown editor that refuses to overwrite a note changed on disk since you opened it. The browser rail splits into an independently scrolling tag cloud and note list. It sits at the top of the sidebar's bottom group and has its own vault search. Its own amethyst theme: glass crystals lining the screen edges, glowing sparkles, and a cursor light the crystals reflect |
| **🔭 The Observatory** | Study courses stored as Obsidian vault markdown: one folder per course with a `_course.md`, topic notes and a `progress.md`. Create, edit, archive and rename courses, or import a University of Waterloo course outline to fill in the learning outcomes, the weekly plan as topics, and the assessments with exam weights, or start from a starter course. Review questions with FSRS spaced repetition in short, priority-ordered observations, and track grades with a calculator per course. Drop PDFs to file them automatically (PowerPoint, Word and HTML files are saved as PDFs first: slides and documents need PowerPoint, Word or LibreOffice, web pages use Edge or Chrome), then **Process all** to pull questions from textbooks, question sheets and slides (with on-device OCR) into Review. With an AI provider set, optional **Ask** chats answer questions from every course, one course or the open PDF, sending only the few pages the AI picks and linking each answer to its pages. Search file names, titles and optionally PDF text across every course or within one, open a course folder in File Explorer, and show any file in its folder. Its own indigo backdrop, a **Settings** section, **N** for a new course and **R** to review. Phases 1 to 3 of 5: integrations and Claude features are still to come |
| **🌌 The Nebula** | A coding agent for your project folders (desktop). Three model tiers: Low (OmniRoute), Medium (NVIDIA NIM Kimi K3 → DeepSeek V4 Flash → Nemotron 3 → OmniRoute), and High (Claude Code). Also: Claude-style effort levels and Auto/Manual/Plan modes, your Claude skills and MCP servers, chat history per project, a context-window meter, per-model token counts, a **Save to vault** button that writes the chat to your Obsidian vault, **project instructions** (free text per project from the project menu, sent to the agent at the start of each chat, kept in localStorage as `crystal-os-nebula-project-instructions`, separate from the folder's own CLAUDE.md/AGENTS.md), **saved prompts** per project (the book button beside the composer inserts one, saves the current input, and edits or deletes them; kept in localStorage as `crystal-os-nebula-saved-prompts`), **Ask my data** (the database button beside the composer attaches a read-only snapshot of your open tasks, the next 14 days of calendar, the last 60 days of transactions and up to five matching vault notes to each question, while it is on), a **Changes** pane after each run to review, revert and commit what the agent changed, and a swirling three-colour nebula. Keyboard shortcuts: **N** new chat, **P** new project, **E** cycle effort, **M** cycle mode (rebindable in Settings) |
| **🌀 The Portal** | Discord, Instagram, and any other https web app as signed-in pages inside Crystal OS: its own app navbar, per-app sessions, unread badges (hidden while a Pomodoro focus phase is running), and a warm black hole behind glass (desktop; the web build opens apps in new tabs) |
| **📝 Quick Add** | Append a timestamped, tagged capture to any vault note without leaving the dashboard |
| **🎮 The Arcade** | Daily games (Wordle, Connections, Contexto, Krillion, or any https address) as pages inside Crystal OS. Clicking a game's **Share** button saves the day's result; each game shows its streak, today's and yesterday's score, the 7-day average against the week before, and the last 7 days; a game you leave is closed after the **Portal unload delay** to free memory, and reloads when you go back (desktop; the web build opens games in new tabs, and **Log clipboard** saves a copied result) |
| **⏱️ Pomodoro** | Customizable focus/break intervals, session tracking, audio notifications, and a countdown in the tray tooltip (Tasks view). Click the time while paused and type minutes (`40`, then Enter, for 40 minutes). Reset (no hover text) during a break skips it and goes back to a fresh focus. On The Engine, **P** pauses or continues the timer and **R** resets it (rebindable in **Settings → In-app shortcuts**). A **Focusing on** picker under Start/Reset links the timer to an open task, by search or by dragging a card from The Engine onto it, and focus time is logged to that task. Focus mode also mutes The Portal while a focus phase runs. See [Pomodoro and tasks](#-pomodoro-and-tasks) |
| **🔔 Notifications** | Desktop toasts before a task is due (from the start of its day or a set number of minutes ahead, once or on every launch), when a task reaches its end time, before each timed calendar event (30 minutes by default, set in Settings; with **Pulse**, 10 minutes before it is time to leave for an event with a location), when a Pomodoro focus or break runs out, when a Portal app's unread count goes up while Crystal OS is not focused or you are in another Portal app (per app, from its right-click menu), when an Orbit review is ready, and when a habit is not ticked by its reminder time. A switch per kind, a Do Not Disturb switch and a daily Do Not Disturb schedule in **Settings → Notifications**. See [Notifications](#-notifications) |
| **🖥️ Desktop shell** | Native Tauri window with PowerShell terminal, tray, always-on global hotkeys, and launch-at-login — the web build is unaffected |
| **🏝️ Dynamic island** | An optional pill at the top of the screen (desktop, off by default) with CPU, RAM and GPU rings, the focus timer, Claude Code status and a pinned stock. Hover it to open tabs for Home, Claude, System, Stocks, Focus and Notes. See [Dynamic island](#dynamic-island) |
| **⚙️ Settings** | Dedicated sidebar page for every preference: hotkeys, launch at login, notifications, vault folder, Nebula keys, models and look, and downloading or building an installer. A search box (Ctrl+F) hides sections that don't match and unfolds the ones that do. **In-app shortcuts** lists every single-key shortcut by page, plus, on the web, **Open search bar** under General (Ctrl+K by default; on desktop the one search shortcut is under **Keyboard shortcuts**); click one to record a new key (Esc cancels), with a warning if another action on that page or a general one already uses it, a Reset per row and a **Reset all**. Shortcuts are single keys and are ignored while you type or a dialog is open; rebinds are saved in localStorage (`crystal-os-keymap`). Click a section's header to fold it away (remembered on this device); switches and sliders glide instead of snapping. **Diagnostics** copies recent errors (unhandled rejections, uncaught errors, failed Supabase saves) with the app version for a bug report; on desktop they are also logged to `diagnostics.log`. The page sits on a rose-and-indigo black hole tearing a star apart, with dark rose glass panels, pink highlights in place of the green accent (menus and switches too), a rose sidebar and Crystal logo, and a matching search bar |
| **📦 Packages** | **Settings → Packages** installs or uninstalls each section (The Orbit, The Engine, The Horizon, The Vault, The Ledger, The Atmosphere, The Archive, The Nebula, The Portal, The Arcade, Terminal). An uninstalled section leaves the sidebar, the phone bar, Home, the search bar and Settings, and its background work (notifications, auto-export, vault live updates, Quick Add) stops; its data is kept, so installing it again brings everything back. The Pulse and Settings are built in; the choice is saved per device. Each section lives in `src/modules/<id>/` with a `manifest.ts` |
| **⌨️ Command Palette** | Global search over tasks, transactions, Courier mail (by subject, sender, company or preview; picking one opens the email), Horizon events (by title, location or description, 30 days back to 90 days ahead; picking one opens it), vault note bodies, Nebula chats (by title or message text, with the matching line; picking one opens it in The Nebula, desktop), the active Nebula project's saved prompts (picking one opens The Nebula with it in the composer) and Settings sections (picking one scrolls to it and unfolds it), plus natural-language `add` / `log` commands and quick actions for a new capture or a new calendar event. With nothing typed it shows a line saying what you can search for, then your 8 most recently opened tasks, notes and events to reopen in one step, then Vault (Quick Add) |
| **🎨 Theming** | Glassmorphism UI with light/dark mode, smooth Framer Motion animations, and themed select/date/time controls in place of native OS chrome |
| **🙈 Privacy mode** | On by default: money amounts (The Vault, The Orbit, the Home page, search results) the names and previews of Archive notes you have not opened, and the note, event, task and chat names on the Home cards are blurred, so the screen is safe to share. Switch it off in Settings → Privacy |
| **📱 Responsive** | Mobile-first design with bottom navigation and collapsible sidebar. **Settings → Navigation** reorders the sidebar's installed pages, hides the ones you do not use, and picks which sit at the top or pinned to the bottom (Settings is always shown); the phone bar and **J**/**K** follow the same order |

### 📸 Screenshots

<sub>Captured with made-up data in the Default theme with the Flux Lines background. The Nebula needs the desktop app and is from an earlier capture.</sub>

<table>
  <tr>
    <td align="center" width="50%"><img src="docs/images/screenshots/home.webp" alt="The Pulse"><br><sub><b>The Pulse</b></sub></td>
    <td align="center" width="50%"><img src="docs/images/screenshots/engine.webp" alt="The Engine"><br><sub><b>The Engine</b></sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="docs/images/screenshots/horizon.webp" alt="The Horizon"><br><sub><b>The Horizon</b></sub></td>
    <td align="center" width="50%"><img src="docs/images/screenshots/orbit.webp" alt="The Orbit"><br><sub><b>The Orbit</b></sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="docs/images/screenshots/vault.webp" alt="The Vault"><br><sub><b>The Vault</b></sub></td>
    <td align="center" width="50%"><img src="docs/images/screenshots/ledger.webp" alt="The Ledger"><br><sub><b>The Ledger</b></sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="docs/images/screenshots/courier.webp" alt="The Courier"><br><sub><b>The Courier</b></sub></td>
    <td align="center" width="50%"><img src="docs/images/screenshots/atmosphere.webp" alt="The Atmosphere"><br><sub><b>The Atmosphere</b></sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="docs/images/screenshots/observatory.webp" alt="The Observatory → Courses"><br><sub><b>The Observatory → Courses</b></sub></td>
    <td align="center" width="50%"><img src="docs/images/screenshots/observatory-course.webp" alt="The Observatory → Topics"><br><sub><b>The Observatory → Topics</b></sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="docs/images/screenshots/observatory-review.webp" alt="The Observatory → Review"><br><sub><b>The Observatory → Review</b></sub></td>
    <td align="center" width="50%"><img src="docs/images/screenshots/deep-sky.webp" alt="The Observatory → Deep Sky"><br><sub><b>The Observatory → Deep Sky</b></sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="docs/images/screenshots/archive.webp" alt="The Archive"><br><sub><b>The Archive</b></sub></td>
    <td align="center" width="50%"><img src="docs/images/screenshots/portal.webp" alt="The Portal"><br><sub><b>The Portal</b></sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="docs/images/screenshots/nebula.webp" alt="The Nebula"><br><sub><b>The Nebula</b></sub></td>
    <td align="center" width="50%"><img src="docs/images/screenshots/settings.webp" alt="Settings → Packages"><br><sub><b>Settings → Packages</b></sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="docs/images/screenshots/settings-ai.webp" alt="Settings → AI"><br><sub><b>Settings → AI</b></sub></td>
  </tr>
</table>

---

## 🏗️ Tech Stack

| Category | Technologies |
|----------|--------------|
| **Frontend** | React 18, TypeScript, Vite |
| **UI** | shadcn/ui (Radix UI), Tailwind CSS, Lucide Icons |
| **State** | TanStack Query (React Query v5) cache for app data, `useSyncExternalStore` stores for UI and settings |
| **Backend** | A local Node API (the `crystal-api` sidecar on desktop, Vite middleware in dev) storing JSON files |
| **Vault** | Vite middleware plugin + `fast-glob` + `gray-matter` (Node-only, server side) |
| **Calendar** | Vite middleware plugin + `google-auth-library` OAuth2 and the Calendar v3 REST API (Node-only, server side) |
| **Desktop** | Tauri 2 (Rust): global hotkeys, autostart, tray, native vault fs — plus a Node sidecar for the web APIs |
| **Terminal** | xterm.js + ConPTY in Rust (PowerShell, desktop only) |
| **The Portal** | Tauri child webviews (WebView2), one data directory per app, throttled and cache-trimmed while off screen (desktop only) |
| **Markdown** | react-markdown + remark-gfm + `@tailwindcss/typography` |
| **Animation** | Framer Motion (slim `m` components; features loaded after first render through `LazyMotion`) |
| **Date/Time** | date-fns |
| **Testing** | Vitest + React Testing Library |

---

## 💾 Install (Windows)

For using Crystal OS rather than working on it. To build from source, skip to [Quick Start](#-quick-start).

### Download

1. Open the [latest release](https://github.com/joezhuo2/crystal-os/releases/latest) and download `Crystal.OS_<version>_x64-setup.exe`.
2. Run it. The installer is not code-signed yet, so Windows SmartScreen may say "Windows protected your PC": click **More info**, then **Run anyway**.
3. Crystal OS installs for your user only (no admin prompt), opens, and adds a gem icon to the tray. It needs WebView2, which Windows 11 already has.

From then on, **Settings → Install & update → Check for updates** installs new versions in place. With **Settings → Notifications → What's new after updates** switched on (off by default), the first launch after an update opens a **What's new** popup with the changelog for every version since the one you had; close it with the button in its top right corner or Esc.

### First-run setup

Crystal OS has no account and no sign-in. Tasks, transactions, habits and review history are JSON files on your computer.

1. For Google Calendar: open Crystal OS and use the **Finish setting up** card on Home (or **Settings → Startup → Local API keys**) to enter the Google client ID and secret; it writes `%APPDATA%\com.crystalos.desktop\.env.local` for you. You can still create that file by hand from [`.env.example`](.env.example).
2. Restart Crystal OS (tray → **Quit Crystal OS**, then open it again).
3. Coming from v0.16 or older: your data was in Supabase. On the first launch Crystal OS copies it to this device, silently if you were still signed in, otherwise after you enter your Supabase email and password once. Nothing is deleted from Supabase. **Start fresh without importing** skips it; to be asked again, delete `data\meta.json` in the folder below.
4. Optional: in **The Archive**, **Choose vault folder** to pick your Obsidian vault; in **Settings → The Nebula**, add a NIM key.

### Where things live

| What | Where |
|------|-------|
| Program | `%LOCALAPPDATA%\Crystal OS\` |
| Settings (`settings.json`), `.env.local`, Portal sessions, Nebula chats | `%APPDATA%\com.crystalos.desktop\` |
| Logs (`diagnostics.log`) | `%LOCALAPPDATA%\com.crystalos.desktop\logs\` |
| Tasks, transactions, categories, habits, review history | `%APPDATA%\com.crystalos.desktop\data\` (one JSON file per table) |

Uninstall from **Settings → Apps → Installed apps**. Your settings and logs stay unless you tick the option to delete app data. See [docs/PRIVACY.md](docs/PRIVACY.md) for everything Crystal OS stores and what it sends where.

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ (recommended: use [nvm](https://github.com/nvm-sh/nvm))
- An Obsidian vault on disk — optional; the app runs without one and The Archive shows a "vault unavailable" notice

### Installation

```bash
git clone https://github.com/joezhuo2/crystal-os.git
cd crystal-os
npm install
cp .env.example .env.local
npm run dev
```

Then edit `.env.local` to point `OBSIDIAN_VAULT_PATH` at your vault, and open http://localhost:8080.

### Environment Variables

```env
# .env.local

# Absolute path to your Obsidian vault. Use forward slashes on Windows.
# Read server-side only (see server/obsidian/plugin.ts) — deliberately NOT
# VITE_-prefixed, so it is never inlined into the client bundle.
OBSIDIAN_VAULT_PATH=C:/Users/you/Documents/MyVault

# Google Calendar. Same rule: server-side only, never VITE_-prefixed.
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:8080/api/calendar/auth/callback
# Written automatically after you click Connect. Leave blank.
GOOGLE_REFRESH_TOKEN=
GOOGLE_REFRESH_TOKENS_EXTRA=
```

Changing `OBSIDIAN_VAULT_PATH` or the `GOOGLE_*` keys requires a dev-server restart — Vite reads them once at config time. The exceptions are `GOOGLE_REFRESH_TOKEN` and `GOOGLE_REFRESH_TOKENS_EXTRA` (further Google accounts, comma-separated), which the OAuth callback also holds in memory, so connecting takes effect immediately.

> **Note:** in development, tasks, transactions, habits and review history are stored in
> `data/` at the project root (git-ignored). There is no account. `/api/*` only answers
> requests that carry the token the dev server hands to its own page, so another site
> open in your browser cannot read or change your data.

---

## 📁 Project Structure

```
server/
├── obsidian/
│   ├── plugin.ts               # Vite middleware: /api/obsidian/* routes
│   ├── vault.ts                # Node vault I/O (fast-glob, gray-matter) over src/lib/vaultCore.ts
│   └── vault.test.ts           # 42 unit tests over vault.ts
├── calendar/
│   ├── plugin.ts               # Vite middleware: /api/calendar/* routes
│   ├── oauth.ts                # OAuth2 client, refresh-token store, consent + revoke
│   ├── events.ts               # Google Calendar calls + event shape mapping
│   ├── envFile.ts              # Read/upsert a single key in .env.local
│   ├── errors.ts               # CalendarError (message + HTTP status)
│   ├── envFile.test.ts         # 12 unit tests over envFile.ts
│   └── events.test.ts          # 21 unit tests over the event mappers
├── auth/
│   └── requireUser.ts          # Local token check for every /api route
├── sidecar.ts                  # Node sidecar (crystal-api): serves the APIs on 127.0.0.1:8787
└── standalone.ts               # Both middlewares, shared by dev server, preview, and sidecar

src/
├── assets/
│   ├── atmosphere-backdrop.webp # The Atmosphere's default background (a misty forest lake)
│   ├── engine-backdrop.webp    # The Engine's red black hole background
│   ├── home-backdrop.webp      # The Pulse (Home) background: a white-gold black hole
│   ├── settings-backdrop.jpg   # Settings background: a rose and indigo black hole tearing a star apart
│   ├── horizon-backdrop.webp   # The Horizon's black hole background
│   └── orbit-backdrop.webp     # The Orbit's pale black hole background
├── components/
│   ├── layout/
│   │   ├── AppSplash.tsx       # "Crystal OS / Loading…" splash while the session restores (Orbit black hole under glass), plus the shared CrystalGem
│   │   ├── Navigation.tsx      # Sidebar + BottomNav (Terminal/Portal/Nebula/Atmosphere/Archive/Horizon/Engine restyle the sidebar); the sidebar expands over the page
│   │   ├── BackdropSlot.tsx    # Keeps a left tab's backdrop mounted, hidden and paused, so switching back is instant
│   │   ├── TerminalStatic.tsx  # Static-noise backdrop for the Terminal tab
│   │   ├── AtmosphereBackdrop.tsx # Living Sky for The Atmosphere: sky, sun/moon, aurora, clouds, rain/snow/lightning
│   │   ├── ImageBackdrop.tsx   # Blurred black hole behind Home, Settings, The Horizon, The Engine, The Orbit or The Portal
│   │   ├── StarCanvas.tsx      # Twinkling star canvas (Atmosphere night sky)
│   │   └── ObsidianBackdrop.tsx # Crystal backdrop and cursor light for The Archive
│   ├── portal/
│   │   ├── PortalNavbar.tsx    # App pills (drag, right-click menu), browser controls
│   │   ├── PortalSkeleton.tsx  # Themed placeholder shown while an app's page loads
│   │   └── AddPortalAppDialog.tsx # Presets + custom https app
│   ├── ui/                     # shadcn/ui components in use, plus app controls (25 files)
│   │   ├── field-controls.tsx  # ThemedSelect, ThemedCombobox, DateField, TimeField (portalled popups)
│   │   ├── glass-tooltip.tsx   # GlassTip: gradient-bordered tooltip used in place of `title`, drawn above the page
│   │   └── dashboard-skeletons.tsx # Per-widget loading skeletons for the home page
│   ├── views/                  # Core pages and shared view components
│   │   ├── HomePage.tsx        # Clock, weather, Vault, Engine, today's events, themed weather, Horizon and Archive widgets (the Engine box themed too)
│   │   ├── HomeGrid.tsx        # Home's rearrangeable grid: drag to move, edit mode to resize, hide and reset
│   │   ├── HomeSpaces.tsx      # Home's themed Nebula, Portal and Terminal boxes
│   │   ├── SettingsPage.tsx    # Hotkeys, launch at login, notifications, vault folder, Atmosphere effects and image, page Backgrounds, Install & update
│   │   ├── InstallerSection.tsx# Check for updates, release picker, installer download, build-from-source log
│   │   └── CategoryManager.tsx # Category CRUD for tasks/finances
│   ├── ChangelogDialog.tsx     # Fixed-size, scrollable "What's new" popup
│   ├── ChangelogNotice.tsx     # Opens ChangelogDialog on the first launch after an update
│   ├── CommandPalette.tsx      # Search, NL commands, vault note results
│   ├── NotificationScheduler.tsx # Checks task due times and calendar reminders every 30 s while signed in
│   └── QuickAddDialog.tsx      # Append a capture to a vault note
├── modules/                    # One folder per installable section (Settings → Packages)
│   ├── registry.ts             # Every module in default sidebar order; the source of TabId
│   ├── types.ts                # ModuleManifest: label, icon, description, page loader, flags
│   ├── home/, settings/        # Manifests for the two built-in pages (their views stay in components/views)
│   ├── orbit/                  # manifest.ts + the page and its components
│   │   ├── OrbitPage.tsx       # The Orbit: weekly/monthly/yearly review cards, reflection and vault export
│   │   ├── OrbitCharts.tsx     # The Orbit's SVG focus bars, money bars and task rings
│   │   ├── FocusPie.tsx        # The Orbit's focus-by-task donut chart and legend
│   │   ├── OrbitAutoExport.tsx # Writes each ready review to the vault when auto-export is on
│   │   ├── OrbitReadyNotifier.tsx # Toast (and native notification) when a review becomes ready
│   │   ├── MoodCard.tsx        # The Orbit's mood against habits-done and focus-time correlation card
│   │   ├── HabitsToday.tsx     # The Today card's habit chips and week/month grid
│   │   └── HabitManager.tsx    # Add, rename, recolour, reorder and remove habits
│   ├── tasks/                  # manifest.ts + the page and its components
│   │   ├── TasksPage.tsx       # Task list, form (with estimates), filtering, Pomodoro
│   │   ├── TaskViewMenu.tsx    # The Engine's Sort & Filter button and popover
│   │   ├── TaskCompletion.tsx  # Check and strikethrough animations for ticking a task card
│   │   ├── CapacityBar.tsx     # Fits today? card for The Engine and the slim strip on Home's Engine card
│   │   ├── PomodoroTimer.tsx   # Focus timer component
│   │   └── PomodoroTask.tsx    # "Focusing on" task picker and drop target under Start/Reset
│   ├── calendar/               # manifest.ts + the page and its components
│   │   ├── CalendarPage.tsx    # Google Calendar: month, week, day + agenda, event CRUD
│   │   └── TimeGrid.tsx        # Hour-by-hour columns for the week and day views
│   ├── financials/             # manifest.ts + the page and its components
│   │   ├── FinancialsPage.tsx  # Period control, totals, charts, transaction list and form
│   │   ├── VaultPanels.tsx     # Budgets, Upcoming (recurring, bills and card payments), Accounts and net worth, Goals
│   │   ├── VaultDialogs.tsx    # Recurring, category rules, CSV import and receipt dialogs
│   │   ├── VaultAutomation.tsx # Logs recurring items and purchases from mail; budget, bill and card payment alerts
│   │   └── FinanceCharts.tsx   # Cash flow, spending donut and savings trend as plain SVG
│   ├── weather/                # manifest.ts + the page and its components
│   │   ├── WeatherPage.tsx     # Detailed weather view
│   │   └── AirSunCards.tsx     # Atmosphere cards: air quality (AQHI), UV index, daylight bar
│   ├── archive/                # manifest.ts + the page and its components
│   │   ├── ArchivePage.tsx     # Vault browser: search, tags, markdown reader, virtualised note list
│   │   └── NoteEditor.tsx      # CodeMirror note editor with mtime-checked saves (lazy-loaded)
│   ├── nebula/                 # manifest.ts + the page and its components
│   │   └── NebulaPage.tsx      # The Nebula: projects, chats, agent runs and diff review (desktop only)
│   ├── portal/                 # manifest.ts + the page and its components
│   │   └── PortalPage.tsx      # The Portal: places the active app's webview over its frame
│   └── terminal/               # manifest.ts + the page and its components
│       └── TerminalPage.tsx    # Up to 5 PowerShell terminals in tabs, up to 4 split on screen (xterm.js, desktop only)
├── contexts/
│   └── AppContext.tsx          # Tasks, transactions, categories: loaded into the React Query cache, read with useTasks/useTransactions(select), written via useAppActions
├── hooks/
│   ├── useVault.ts             # React Query bindings: /api/obsidian/* on web, Rust on desktop
│   ├── useGoogleCalendar.ts    # React Query bindings for /api/calendar/*
│   ├── useGlobalHotkey.ts      # useGlobalHotkeys (settings) + usePaletteHotkey (search) + useHomeHotkey (Home)
│   ├── usePomodoro.ts          # Pomodoro store bindings (page + tray share src/lib/pomodoro.ts)
│   ├── useCompletionHold.ts    # Short hold before a ticked task saves, so its animation plays (cancellable)
│   ├── usePortal.ts            # Portal store bindings, overlay occlusion, session start
│   ├── useTrayQuickAdd.ts      # Tray Quick Add events
│   ├── useEscapeKey.ts         # Stacked Escape-to-close for overlays (topmost closes first)
│   ├── useWeather.ts           # Weather API integration + searchable city list
│   ├── useAirQuality.ts        # AQHI at the station nearest the city, with its 24 h forecast
│   ├── useTodayCapacity.ts     # Today's estimates against the work window and calendar, on a minute clock
│   ├── useSkyScene.ts          # Living Sky state: phase of day, weather look, moon, for the chosen city
│   └── use-toast.ts            # Toast notifications (Sonner)
├── lib/
│   ├── localDb.ts              # Query client for the local JSON store (server/data)
│   ├── offlineQueue.ts         # Task/transaction writes kept in localStorage while the local API is unreachable, replayed in order
│   ├── undo.ts                 # 5 s Undo toast and the patch that restores changed task fields
│   ├── pendingEventDeletes.ts  # Calendar deletes held for the Undo window, hidden from every loaded range until sent
│   ├── weatherNudge.ts         # One-line weather nudge for the Home weather box, from the hourly forecast
│   ├── airQuality.ts           # AQHI and UV risk bands and advice, nearest AQHI station, forecast peak, UV outlook
│   ├── daylight.ts             # Daylight left / time to sunrise, and day length change (sunrise equation)
│   ├── notifications.ts        # Desktop toasts: what to say and when (tasks, events, Pomodoro, Portal), delivery, Do Not Disturb
│   ├── notifySettings.ts       # Notification switches and the event reminder lead time (localStorage)
│   ├── pulse.ts                # Pulse reminders: drive time to an event's location (Nominatim + OSRM), cached
│   ├── navSettings.ts          # Sidebar layout: page order, hidden pages, top or bottom group (localStorage)
│   ├── privacySettings.ts      # Privacy mode switch (localStorage, on by default); blurs [data-private] content
│   ├── appUi.ts                # Transient UI store: open forms, Quick Add draft, selected note, palette jump requests (useAppUi(selector))
│   ├── recents.ts              # Recently opened tasks, notes and events for the command palette (localStorage, per user)
│   ├── settingsSections.ts     # Settings sections and their keywords, for the command palette to search and jump to
│   ├── vaultCore.ts            # Shared vault logic: parsing, search index, tags, quick-add formatting
│   ├── wikilinks.ts            # Archive reader: wikilink targets mapped once per listing, note connections (links to / linked from)
│   ├── vaultNative.ts          # Desktop vault client for src-tauri/src/vault.rs
│   ├── obsidianScene.ts        # Archive backdrop: crystal shapes, edge layout, cursor light maths
│   ├── terminalNative.ts       # Desktop terminal bridge (terminal_* commands, event routing per shell)
│   ├── portalApps.ts           # Portal presets, URL/id validation, badge parsing
│   ├── portalStore.ts          # Module-level Portal store: apps, active app, badges
│   ├── portalNative.ts         # Desktop Portal bridge (portal_* commands)
│   ├── changelog.ts            # Last-launched version (localStorage) and CHANGELOG.md sections since it
│   ├── installerNative.ts      # Desktop installer bridge (installer_* and update_* commands, version helpers)
│   ├── homeTasks.ts            # Home Engine ordering: priority ranks, upcoming tasks
│   ├── capacity.ts             # Task estimates, busy intervals from events, today's planned vs free time
│   ├── freeSlot.ts             # "next 5h" in the palette: the next free block in the work day
│   ├── capacitySettings.ts     # The Engine's work window (localStorage)
│   ├── boardColumns.ts         # The Board's columns (every category, Overdue, Done), priority rows, and what a drop does
│   ├── taskView.ts             # The Engine's sort and filters, applied to List and Board, saved per device in localStorage
│   ├── homeLayout.ts           # Home grid order, hidden widgets and sizes, saved in localStorage
│   ├── timeGrid.ts             # Week/day view dates and overlapping-event layout
│   ├── atmosphereScene.ts      # Living Sky maths: sky phase, weather codes → effects, aurora/star strength, moon, pine ridge
│   ├── atmosphereStore.ts      # Atmosphere settings: city, weather effects, aurora, background image and its blur
│   ├── atmosphereImage.ts      # Background image: checks, scaling, baked blur, IndexedDB storage
│   ├── orbitReview.ts          # Review periods (Mon–Sun, months, ready at 6 PM), stats, trends, estimates vs actual, agenda, markdown export
│   ├── habits.ts               # Habit active days, streaks, the Today grid and per-period summaries
│   ├── habitReminders.ts       # Per-habit reminder time and daily count (localStorage)
│   ├── orbitStore.ts           # The Orbit's per-device state: auto-export, seen reviews, Weekly/Monthly/Yearly choice
│   ├── imageBackdrop.ts        # Home, Settings, Horizon, Engine, Orbit, Portal and Archive backgrounds: bakes and decodes the page and Home box blurs once per image and blur
│   ├── backdropSettings.ts     # Per-page background settings: your own image (IndexedDB), page blur (15%), Home box blur (25%) and opacity
│   ├── backdropSlot.ts         # Whether the surrounding backdrop is on screen; useBackdropStill pauses its loops when not
│   ├── frameLoop.ts            # fps-capped draw loop for backdrop canvases; sleeps on a timer between frames
│   ├── pomodoro.ts             # Module-level Pomodoro store (page + tray agree), linked task and run splitting
│   ├── focusTask.ts            # Keeps the Pomodoro's linked task in step with the task list; the picker's options
│   ├── tray.ts                 # Tauri tray events → app, app state → tray menu
│   ├── hotkey.ts               # Hotkey parsing + combo validation
│   ├── platform.ts             # isDesktop(), apiUrl(), usesSidecar(), openExternal()
│   ├── apiRequest.ts           # Authenticated fetch wrapper for server routes; starts the desktop sidecar on first use
│   ├── sidecarNative.ts        # ensureSidecar(): asks src-tauri/src/sidecar.rs to start crystal-api
│   ├── viewLoader.ts           # Every view as a lazy chunk; preloads the most visited after startup
│   ├── chartGeometry.ts        # Ticks, scales, monotone curves and donut arcs for the SVG charts
│   ├── motionFeatures.ts       # framer-motion's domMax features, loaded by App's LazyMotion
│   ├── seedCategories.ts       # Default task/finance category seeds, only after a successful empty fetch
│   └── utils.ts                # cn(), useDebouncedValue(), date helpers, formatters
├── pages/
│   ├── Index.tsx               # Main layout, view registry, global overlays
│   └── NotFound.tsx
├── App.tsx                     # Providers + Router setup
└── main.tsx                    # Entry point

src-tauri/
├── src/
│   ├── main.rs                 # Entry point; single-instance enforcement
│   ├── lib.rs                  # App setup: plugins, tray, hotkeys, command registration
│   ├── window.rs               # Show/hide-to-tray close behaviour
│   ├── tray.rs                 # System tray menu + Pomodoro status updates
│   ├── hotkey.rs               # RegisterHotKey bindings (Alt+Space, Alt+Shift+Space, Alt+Shift+H, Alt+Shift+D, Alt+Shift+C, Alt+Shift+I)
│   ├── autostart.rs            # Launch-at-login (--hidden) registration
│   ├── settings.rs             # settings.json read/write (hotkeys, vaultPath, launchAtLogin, installerSourceDir)
│   ├── vault.rs                # Native vault I/O: list/read/write/status/watch
│   ├── terminal.rs             # ConPTY PowerShell shells (up to 5)
│   ├── portal.rs               # Portal child webviews: show/hide/fade, snapshots, per-app data, sign-out, background memory
│   ├── portal/webview2.rs      # WebView2 page capture, tab-shortcut forwarding, memory level for Portal apps
│   ├── installer.rs            # GitHub releases, installer download, build:desktop from a checkout
│   ├── updater.rs              # Check for updates and install in place (tauri-plugin-updater)
│   └── sidecar.rs              # Starts crystal-api on the first /api/* request, kills it on exit
├── capabilities/
│   └── default.json            # App command allowlist by name
└── tauri.conf.json             # Window, tray, bundle config
```

---

## 📖 The Archive (Obsidian integration)

Crystal OS reads your vault directly off disk, through one of two backends behind the same hooks (`src/hooks/useVault.ts`):

- **Web** — a Vite middleware plugin. `fast-glob` and `gray-matter` are Node-only and the vault is a local directory, so that work happens server-side and the browser bundle only ever sees JSON. The vault is set with `OBSIDIAN_VAULT_PATH`.
- **Desktop** — Rust commands in `src-tauri/src/vault.rs`, on a folder picked in the app. See [Desktop App → Vault](#-desktop-app-tauri).

Parsing, search ranking, tag handling, and quick-add formatting live in `src/lib/vaultCore.ts` and are shared by both, so the two behave the same.

### Endpoints

| Method | Route | Purpose |
|--------|-------|---------|
| `GET` | `/api/obsidian/notes` | List notes (`?q=` search, `?tag=` filter, `?limit=`) |
| `GET` | `/api/obsidian/notes?path=<rel>` | Read one note, including its body |
| `POST` | `/api/obsidian/quick-add` | Append `{ text, notePath?, tags? }` to a note |
| `GET` | `/api/obsidian/raw?path=<rel>` | A note's whole file, frontmatter included, with its `mtime` (for the editor) |
| `PUT` | `/api/obsidian/note` | Replace a note with `{ path, content, expectedMtime }`; `409` if it changed on disk since `expectedMtime` (2 MB cap) |

The middleware is mounted on both the dev server and `vite preview`. It is **not** part of a static production build — a bare `dist/` deployment has no vault access.

### Behaviour

- **Search ranking** — title (exact > prefix > substring) beats tags beats path beats body; body hits return a snippet so the UI can show *why* a note matched.
- **Frontmatter** — `title`, `tags`, `date`, and `status` are modelled explicitly; every other key is surfaced as-is in the reader.
- **Wikilinks** — `[[Note]]`, `[[Note|alias]]` and `[[Note#Heading]]` resolve to in-app navigation (a heading link opens the note); unresolved links stay plain text rather than becoming dead anchors. Under each note, **Connections** lists **Links to** (its outgoing wikilinks) and **Linked from** (backlinks), both clickable, plus **Shares a category**: other notes with any of the note's tags or `categories`/`category` frontmatter values (wikilink values like `[[Books]]` included), most overlap first; the listing carries each note's lowercased link targets (`links`), extracted in `vaultCore.ts`.
- **Quick Add** — appends a `- **HH:MM** text` bullet under a `## YYYY-MM-DD` heading, creating the note (and any parent directories) when missing. Supplied tags are merged into the note's frontmatter; the existing YAML list style (inline or block) is preserved and no other key is reformatted.
- **Editing** — **Edit** in the reader opens the whole file, frontmatter included, in CodeMirror (`src/modules/archive/NoteEditor.tsx`, loaded only when first used). **Save** or Ctrl+S writes it back with the `mtime` it was opened at; if Obsidian saved the note in between, the save is refused and you choose **Discard mine, load theirs** or **Overwrite with mine**. Unsaved edits survive switching notes or tabs as a draft until the window closes.
- **Caching** — parsed notes are cached per path and invalidated on `mtime` change.
- **Keyboard shortcuts** — **N** opens Quick Add to write a new note and **/** jumps to **Search the vault**. Both are ignored while you type in a field or a dialog is open, and can be rebound in Settings.

### Layout

The global search bar is an overlay, so the rail runs down to the bottom of the window. It is a fixed-height column split into two halves that scroll independently: the tag cloud on top, the filtered note list below, with the note count between them as a divider and the search field pinned above both. Each half is `flex-1 basis-0 min-h-0`, so a vault with many tags cannot crowd the list out of view, and a vault with few tags leaves the extra space to the list. Past 80 notes the list is virtualised (`@tanstack/react-virtual`): only the rows in view are mounted, so large vaults scroll smoothly; smaller lists keep their staggered entrance.

### Theme

The Archive has its own dark amethyst look. The panels, tags, note list, buttons, and sidebar turn violet, and `ObsidianBackdrop` (`src/components/layout/ObsidianBackdrop.tsx`) draws the scene behind them with CSS, SVG, and DOM only (no canvas, WebGL, or 3D library):

- **Crystals.** 53 glass crystals grow in from the four corners and edges, in five faceted shapes. Clusters sit every 12–16% along each edge, so the border reads as one continuous band of crystal, at resting opacities between 0.3 and 0.9. Each one is tilted to point into the screen and pushed out along its own axis until its flat base sits past the edge, so no root is ever on screen. The layout is seeded, so it is the same on every visit (`src/lib/obsidianScene.ts`). The resting glass is painted with gradients only, with no `backdrop-filter`, and every third crystal holds still while the rest float.
- **Sparkles.** 80 four-point stars (10–22 px; 60, 44 and 32 on 1.25×, 1.75× and 2.5× displays, which paint each one at several times the pixels) twinkle at random across the background, and one (24–40 px) sits near the tip of each crystal, on top of the glass. Each star is a bright white core with two thin rays drawn as gradients (so they stay crisp at any size), and a soft violet glow that twinkles with it. In performance mode and with reduced motion the stars hold still at 80% instead of twinkling.
- **Still while scrolling.** While anything on the page scrolls, the floating crystals, twinkles, haze and aura pause where they are and pick up again 180 ms after the scroll stops, so the scroll gets the frames.
- **Cursor light.** A soft violet aura follows the pointer and breathes between 0.5 and 0.8 opacity. It fades out when the pointer leaves the window.
- **Reflections.** A crystal near the pointer lights up: a brighter rim, a halo, and a second glass layer with a stronger `backdrop-filter` (brightness, saturation, contrast) that carries a glint positioned where the pointer is. The light is worked out in the crystal's own rotated frame, so tilted crystals light along their length.

The pointer never touches React state. One `pointermove` listener schedules at most one animation frame. That frame reads every crystal's position first, then writes `--obsidian-mx`/`--obsidian-my` on the backdrop and `--lit`/`--lx`/`--ly` on each crystal it lights, skipping crystals that stay dark. The CSS turns those properties into `transform` and `opacity`, which the compositor handles. The floating, twinkling, growing, and breathing animations use only transforms and opacity. Only a lit crystal has a live blur: its reflection layer, halo and bright rim are `visibility: hidden` while it is dark, so those filters only run near the pointer. A blur on every crystal would be recomputed every frame, because the drifting haze and floating crystals behind it never stop moving. With reduced motion on, the animations stop and the cursor light still works.

### Safety

On the web, every filesystem access goes through `resolveVaultPath`, which rejects absolute paths, drive letters, and any traversal escaping the vault root. On desktop, `vault.rs` does the same and also refuses `..`, NTFS stream names, and symlinks or junctions that lead out of the vault. Request bodies are capped at 64 KB, capture text at 10,000 characters, and tags at 12 per request / 60 characters each, validated against the Obsidian tag charset.

---

## 🌌 The Atmosphere (Living Sky)

The weather tab draws a Living Sky behind its panels (`src/components/layout/AtmosphereBackdrop.tsx`), and the weather box on Home wears a small CSS-only version of it. The panels and sidebar switch to deep night glass so text stays readable over a bright sky.

- **The sky, always on.** The gradient follows the time of day for the chosen city: dawn and dusk run 45 minutes either side of that day's sunrise and sunset, with day between them and night outside. Phases cross-fade over four seconds. The sun glows high by day and low on the horizon at dawn and dusk; the moon is drawn in its current phase and illumination; stars twinkle at night and faintly at twilight. Without usable sunrise and sunset times, 6:30 and 19:30 are used.
- **Weather effects** (Settings → The Atmosphere, on by default). The current Environment Canada icon code sets cloud cover, rain, snow, sleet, fog and lightning (`skyWeather` in `src/lib/atmosphereScene.ts`). Two tiled cloud bands drift across the sky, an overcast layer darkens it, and one canvas draws rain, snow and lightning at 30 fps. A strike flashes the sky, draws a bolt, and briefly lights up the clouds and the aurora.
- **Aurora** (on by default). Three ribbons of northern lights sway on their own and bend toward the cursor over a pine treeline. They sit behind the clouds and rain, at full strength at night and faint by day. As with the Archive light, the cursor never touches React state: one frame per move writes `--bend-x` on the field and CSS does the rest.
- **Background image.** By default a misty forest lake (`src/assets/atmosphere-backdrop.webp`), loaded once there is no image of your own, so a saved image never flashes the default first. Choose a PNG or JPEG (up to 25 MB) in Settings to replace it, or remove yours to go back to the default. Your image is checked, scaled down to 2560 px on its longest side, and stored in IndexedDB on this device (`src/lib/atmosphereImage.ts`). The image is shown under frosted glass behind the page and the Home box; the sky becomes a light tint of the current phase over it, and the sun, moon, stars, aurora and weather draw on top.
- **Image blur** (0–100%, default 50%). How much the glass frosts the image, up to a 40 px blur. The store bakes a blurred 1600 px copy on a canvas whenever the image or the setting changes (the slider commits on release), and the page shows that copy as a plain image. There is no live CSS blur and no blend mode on the aurora: together with the aurora's large moving layers, they could make the desktop WebView drop the photo on high-DPI screens.

Both switches work together or apart; with both off you get the background image under the sky's tint for the time of day (the plain sky only if the image cannot load). The city picked on the page is shared with the Home box and the backdrop (`src/lib/atmosphereStore.ts`, same `crystal-os-weather-city` key as before). The picker searches every Environment Canada city page location by name or forecast region, and suggests the nine GTA-area cities before you type. **Update location on launch** (Settings → The Atmosphere, off by default) does the same once at the start of every launch, silently, and leaves the city alone if the position cannot be found. **Use my location**, at the top of the picker, opens a themed confirmation (centred, in the sky's colours) and then asks the system for a rough position (Windows Location on desktop, so location services must be on) and picks the nearest location within 100 km (`nearestCity` in `src/hooks/useWeather.ts`); the position is used once and never stored or sent. If access is off, the request times out, or you are outside Canada, the row says so and the city is left as it was. Every canvas pauses while the window is hidden, and performance mode or reduced motion shows a still frame with no lightning.

**Air, UV and daylight.** Under the hourly and 7-day forecasts, The Atmosphere has four cards: Air Quality, UV Index, Sun & Moon and Wind Details.

- **Air Quality** shows the Air Quality Health Index from the Environment Canada AQHI station nearest the city (`useAirQuality` in `src/hooks/useAirQuality.ts`): the latest hourly reading as a whole number (10+ above 10), its risk band in colour (1–3 low, 4–6 moderate, 7–10 high, above 10 very high) with the advice for the general public, a ten-step scale, the highest hour of the station's newest forecast in the next 24 hours, and which station it is, how far away and when it was measured. Stations are looked up in a box around the city's point with `latest=true`, and only one within 75 km counts, so a small or northern location says there is no station nearby rather than borrowing a far city's air. It refreshes every 20 minutes; the forecast is optional, so a station without one still shows its reading.
- **UV Index** shows the UV index from the forecast for the next daytime period (today, or tomorrow after dark, since night periods have none) with its band (0–2 low, 3–5 moderate, 6–7 high, 8–10 very high, 11+ extreme) and advice, the current hour's value when the hourly forecast has one, and the hour it peaks (`uvOutlook` in `src/lib/airQuality.ts`).
- **Sun & Moon** gains a daylight bar under sunrise, sunset, day length and the moon: by day how much daylight is left and how far through the day it is, by night the time to sunrise and how far through the night (`daylightState` in `src/lib/daylight.ts`), and how much longer or shorter today is than yesterday, worked out from the city's point with the sunrise equation (`dayLengthChangeSeconds`). Times on these cards use the device clock and update every minute.

**Weather nudges on Home.** Under the condition and city, the Home weather box adds one line when the hourly forecast calls for it (`weatherNudge` in `src/lib/weatherNudge.ts`): rain, snow, freezing rain or thunderstorms starting in the next 12 hours ("Rain from 4 PM, take an umbrella", "Snow from 1 AM tomorrow, wear boots") or, when it is already falling, when it stops ("Rain until 6 PM"); a windchill (or temperature) of −20 °C or below in the next 24 hours ("−23 °C windchill tomorrow morning"); or 30 °C or above ("Up to 33 °C this afternoon, drink water"). A "Chance of …" hour counts only at 40% or more. Freezing rain and thunderstorms come first, then cold, then rain or snow, then heat; with nothing to say the line is left out. Times use the device clock and are worked out again whenever the box renders, so a start time turns into an end time once it begins.

---

## 📅 The Horizon (Google Calendar integration)

The calendar tab reads and writes your real Google Calendar. The client secret and refresh token must never reach the browser, so every Google call happens in a Vite middleware plugin and the bundle only ever sees JSON — the same shape as the Obsidian tier above.

**Look.** A black hole with a blue accretion disk sits behind the page (`src/components/layout/ImageBackdrop.tsx`), and the "Today on the Horizon" box on Home wears it too. The image ships in `src/assets/horizon-backdrop.webp` and is blurred with the Atmosphere's baked blur (`blurImage`), at 15% for the page and 25% for the Home box, once per session (`src/lib/imageBackdrop.ts`), so neither runs a live CSS blur. **Settings → Backgrounds** changes this per page: pick the page, then choose a PNG or JPEG of your own (checked, scaled and stored in IndexedDB on this device like the Atmosphere's), the page blur, the Home box blur and the image opacity, or **Reset** the amounts to their defaults (`src/lib/backdropSettings.ts`). The page's palette is electric blue over deep navy: logo, buttons, sidebar, event dots, dark blue glass panels, and the dropdowns and date pickers, which render into `<body>` and so read the palette from a `horizon-theme` class set there while the tab is open. The Engine gets the same treatment with a red black hole (`src/assets/engine-backdrop.webp`) and an ember palette (orange buttons and rings, dark ember glass, `engine-theme` on `<body>`), with the same blur and glass opacity.

### Setup

1. In the [Google Cloud Console](https://console.cloud.google.com/), create a project and enable the **Google Calendar API**.
2. On the OAuth consent screen, choose **External**, add your own account under **Test users**, and add the scopes `.../auth/calendar.events` and `.../auth/calendar.readonly`.
3. Create an OAuth client of type **Web application** with the authorized redirect URI `http://localhost:8080/api/calendar/auth/callback` — it must match `GOOGLE_REDIRECT_URI` exactly.
4. Put the client id and secret in `.env.local`, restart the dev server, open **The Horizon**, and click **Connect Google Calendar**.

### Endpoints

| Method | Route | Purpose |
|--------|-------|---------|
| `GET` | `/api/calendar/status` | `{ configured, connected, account? }` — drives the connect UI |
| `GET` | `/api/calendar/auth/start` | Redirect to Google's consent screen |
| `GET` | `/api/calendar/auth/callback` | Exchange the code and store the refresh token |
| `POST` | `/api/calendar/auth/disconnect` | Revoke the grant and forget the token |
| `GET` | `/api/calendar/calendars` | List the calendars you can pick between |
| `GET` | `/api/calendar/events` | List events (`?calendarId=&timeMin=&timeMax=`) |
| `POST` | `/api/calendar/events` | Create an event |
| `PATCH` | `/api/calendar/events/:id` | Update an event (`?scope=single\|all`) |
| `DELETE` | `/api/calendar/events/:id` | Delete an event (`?scope=single\|all`) |

As with the vault, the middleware is mounted on the dev server and `vite preview` only — a bare `dist/` deployment has no calendar access.

### Behaviour

- **Tokens** — only the refresh token is persisted, mirrored into `.env.local` on a single line without disturbing anything else in the file. The access token lives in process memory and is refreshed automatically. Neither is ever sent to the browser.
- **Dates** — Google's `date`/`dateTime` union is flattened server-side into the `YYYY-MM-DD` + `HH:MM` strings the rest of the app uses, and an all-day event's exclusive end date is shifted back so it reads inclusively. Wall-clock parts are read off Google's own strings, so an event shows the time its calendar says it is, not the server's.
- **Recurrence** — the form writes a single `RRULE` (daily/weekly/monthly/yearly, with an optional end date). Listing expands a series into instances, so editing or deleting one asks whether you mean *this event* or *all events*; leaving the repeat field alone never rewrites the series.
- **Deleting** — the only destructive action in the app behind a confirmation dialog. Nothing is removed until you confirm.
- **Keyboard shortcuts** — `V` cycles month, week, day and agenda; `N` opens the New Event form; `T` opens today in the month view; `Shift+Q` disconnects Google Calendar (no confirmation, as with the button).

### Safety

The consent flow carries a random `state` nonce that is verified on callback and expires after 10 minutes. Request bodies are capped at 64 KB. `google-auth-library` is Node-only and is never imported from `src/` — the client re-declares the event types it needs. The server calls the Calendar REST endpoints directly through `OAuth2Client.request` rather than the full `googleapis` client, which kept the desktop sidecar bundle at 13.5 MB (now about 650 KB).

---

## 📶 Offline queue

Every task, transaction and completion write goes through `saveWrite` in `src/contexts/AppContext.tsx`. When the browser is offline, or a request gets no answer (or a 401, 408, 429, 502, 503 or 504), the write is not reported as failed: it is added to a queue in `localStorage` (`crystal-os-offline-queue:<user id>`), the list updates as if it had saved, and a "Saved on this device" notice appears. The queue (`src/lib/offlineQueue.ts`) is replayed in order on the browser's `online` event, every 30 s while it is not empty, and before the data loads at sign-in or app start. A write the server rejects during replay is reported and dropped; anything after it still goes through.

- **Ids come from the device.** Inserts send a `crypto.randomUUID()` id, so a task added offline can be edited, completed or deleted before it is sent. Edits to a queued row fold into its queued insert; deleting a queued row drops it from the queue. A replayed insert that had already landed (duplicate key) counts as sent.
- **Order is kept.** While anything is queued, new writes queue behind it rather than going straight out, and a replay stops at the first write that still can't get through.
- **Reloads keep queued changes.** A load overlays queued edits and deletes on the rows it fetches and adds queued inserts, so nothing waiting disappears from the lists.
- **Per account.** Each user's queue is separate; one left when signing out is sent at that user's next sign-in.

Categories, habits, focus sessions and settings are not queued and still report a failed save.

## 🔔 Notifications

Crystal OS shows native toasts (Windows notifications on desktop through `tauri-plugin-notification`, the browser's Notification API on the web). The first one asks for permission. **Settings → Notifications** has a switch for each kind, the reminder lead time, a **Do Not Disturb** switch that silences them all without touching the others (also on a global hotkey, `Alt+Shift+D` by default, changed in **Settings → Keyboard shortcuts**), **Scheduled Do Not Disturb** that does the same every day between **Quiet from** and **Quiet until** (10 PM to 7 AM by default; a start later than the end runs past midnight, equal times mean no quiet hours), and **Send test**. Reminders held during scheduled quiet hours show once they end, as after the manual switch. **What's new after updates** (off by default) opens the changelog popup on the first launch after an update.

- **Task due times.** When an open task reaches its end time ("Due now: File taxes", with the priority if it is high or urgent), including each occurrence of a repeating task. A due time is still announced up to 10 minutes late, so a sleeping timer or opening the app just after it does not lose it.
- **Task reminders.** A heads-up before an open task is due, ahead of its "Due now" toast. **Remind tasks** picks **At the start of the day** (every open task ending today, untimed ones too, until its end time: "Due today: File taxes") or **Minutes before** (timed tasks within **Remind before tasks** of their end time, 30 by default, 1 to 1440, across midnight too: "Due soon: File taxes", "Due at 5:00 PM, in 20 min"). **Show task reminders** picks **On one launch** (once per task and day) or **On every launch** (again each time Crystal OS starts while the reminder still applies). While Do Not Disturb is on nothing is shown or recorded, so a reminder still due appears once it is turned off. Completed and snoozed tasks stay quiet.
- **Calendar reminders.** Before each timed event in the Google calendar picked in The Horizon: 30 minutes by default, 0 (as it starts) to 1440. Opening the app inside that window still reminds, with the time actually left ("In 8 min, at 3:00 PM · Main St"). All-day events get none. **Pulse reminders** (on by default) time the drive from where you are now to the location of each event in the next 6 hours, and remind 10 minutes before it is time to leave instead ("In 55 min, at 3:00 PM · Leave by 2:15 PM (45 min drive) · Main St"). The address is found with OpenStreetMap Nominatim and the drive timed with the public OSRM server, every 30 minutes; meeting links, places that cannot be found and a refused location fall back to the default lead. The next 50 hours of events are fetched every 10 minutes, also while the window is hidden in the tray; on desktop nothing is fetched until the calendar has been connected once, so the sidecar is not started for nothing.
- **Pomodoro.** When a focus session or a break runs out, wherever it was started. Pausing and resetting stay quiet.
- **Portal messages.** When a Portal app's unread count goes up while Crystal OS is not focused, even if it was left on The Portal, or while you are in a different Portal app (not in the app itself, where a rise is your own send or read; and not while a Pomodoro focus phase is running: see [Pomodoro and tasks](#-pomodoro-and-tasks)) ("Discord: 2 new · 5 unread", or "New activity" for a site that only shows a dot). The count an app opens with is not announced. Only loaded apps report, so an app with **Keep loaded in background** off stays quiet once it closes. Turn it off for one app with **Notify on new messages** in its right-click menu.
- **Orbit reviews.** When a weekly, monthly or yearly review becomes ready (6 PM on Sunday, the month's last day or December 31), or the next time the app opens if it was closed then and the review has not been opened. Each review is announced once, as an in-app toast ("Weekly review ready", with the period) whose **Open** goes to The Orbit on that review, plus a native notification while Crystal OS is not focused. Reviews ready together, such as a week and a month ending the same Sunday, share one toast ("Weekly and monthly reviews ready"). While the switch or Do Not Disturb is off, nothing is announced or recorded, so a review still unopened is announced once they allow it again. Announced periods are kept in `localStorage` (`crystal-os-orbit-notified`).
- **Budget alerts.** When a category reaches 80% of its monthly budget in The Vault, and again when it is used up, once each per month.
- **Bill reminders.** The day before and on the day a bill found in your mail is due, until it is logged or dismissed in The Vault.
- **Card payments.** When a credit card account's payment in The Vault is three days away or less, and again on its due day ("Visa payment due in 3 days"). They follow the **Bill reminders** switch.
- **New mail.** With **Settings → The Courier → Auto fetch in the background** set to a number of minutes (0, the default, is off), mail is fetched on that interval, even from the tray, and one toast announces what is new: the sender and subject, or a count.
- **Job follow-up reminders.** When a job application or interview found in your mail has had no reply for a week ("Follow up with Acme"), shown when you open The Courier.
- **Habit reminders.** Set a time on a habit with the bell in The Orbit's habit manager ("Habit: Read", "Not ticked yet today · reminder set for 8:00 PM"). From that time it reminds once an hour while the habit is not ticked today, up to its **times a day** (1 by default, 0 for no limit until midnight). **Remind habits on every startup** also reminds once on each launch for every habit past its time and not ticked, even after its count for the day. Reminder times are kept on this device in `localStorage` (`crystal-os-habit-reminders`); archived habits stay quiet.

What to say and when lives in `src/lib/notifications.ts` (pure, tested); `src/components/NotificationScheduler.tsx` checks tasks and events every 30 s while signed in, and the Pomodoro and Portal stores are watched from `main.tsx`. Each task and event reminder is shown once: its key is kept in `localStorage` (`crystal-os-notified`, two days), so a restart does not repeat it. Settings are saved in `crystal-os-notifications`.

## 🙈 Privacy mode

**Settings → Privacy → Privacy mode** (on by default) blurs anything marked private, so a shared screen or a glance over your shoulder gives nothing away:

- **Money.** Amounts in The Vault (transactions, category totals, chart axes and tooltips), The Orbit's Money card, the Home page's Vault card and transaction results in the command palette.
- **The Archive.** Note names and search previews in the list, and the names of linked and related notes, until you open the note.
- **Home.** The note names on the Archive card, event names on the Horizon card, task names and the next-task nudge on the Engine card, and the last chat's title on the Nebula card. Counts, times and app names stay readable.

`src/lib/privacySettings.ts` keeps the switch in `localStorage` (`crystal-os-privacy-mode`); `src/lib/appActivity.ts` puts `privacy-mode` on `<html>`, and `index.css` blurs every element with `data-private` while it is there.

## ⏱️ Time estimates and capacity

**End time follows start time.** In the task form and the Horizon's event form, picking a new start time moves the end to one hour later (9:00 AM start, 10:00 AM end). Past midnight the end rolls to the next day (11:30 PM start, 12:30 AM the next day). Clearing the start leaves the end alone, and the end can still be changed on its own afterwards. The rule lives in `src/lib/autoEndTime.ts` (unit-tested).

**Estimates.** The task form has an **Estimate** row: chips for 15m, 30m, 1h, 2h and 4h (tap the lit one again to clear it) and a minutes box for anything else, up to 1440. It is effort, not scheduling: start and end still say when a task is due. Estimates are stored in `tasks.estimate_minutes` ([migration 0005](supabase/migrations/0005_task_estimates.sql)).

**Fits today?** A card at the top of The Engine, and a slim bar on Home's Engine card, compare two numbers (`todayCapacity` in `src/lib/capacity.ts`):

- **Planned:** the estimates of today's open tasks, repeats included. Overdue tasks are left out. Tasks without an estimate add nothing and are counted instead ("2 tasks without an estimate").
- **Free:** the work window (**Settings → The Engine**, 9 AM to 5 PM by default, per device) from now until it ends, minus timed events in the Google calendar picked in The Horizon. Overlapping events count once, events that cross midnight are clipped to today, and all-day events are ignored. Without a connected calendar, free time is the window alone and the card says so.

Home's Engine card shows the same numbers as a free-time bar (the rest of the work day, its free part, and the planned work over it) with a one-line nudge toward the next task that fits, in one of six wordings that change hourly (`suggestNextTask`). Once today's tasks are all done, the nudge offers an upcoming task instead, highest priority first, then earliest date (`suggestUpcomingTask`).

The bar is green while the work fits, amber past 85% of free time, and red with the part that does not fit striped once it is over ("Over by 45m"). It updates every minute on the device clock and reuses the Home Horizon card's cached events, so it makes no extra calendar request.

## 📝 Notes and subtasks

**Notes.** The task form has a **Notes** box for free text (up to 10,000 characters). A task with notes shows a note icon on its card.

**Linked note.** The task form has a **Linked note** search over your Obsidian vault. Pick a note to link it (the unlink button clears it); the task card then shows a note icon that opens the note in The Archive. Needs the optional `note_path` column from `supabase/migrations/0009_task_note_link.sql`.

**Subtasks.** A task has two kinds of subtask, counted together:

- **Checklist items**, light rows that live on the task. Add, tick, rename (click the text), drag to reorder and delete them in the task form or straight on the card.
- **Child tasks**, full tasks nested under another task, each with its own dates, priority and estimate. Nesting is one level deep: a child cannot have children, and a task with children cannot be nested.

Each card shows **+3 subtasks** while any are open, then **All 4 done** in green. The parent does not complete itself; you tick it. Click a card (or its chevron) to expand it: its notes, its checklist, and its child tasks, each with a tick, an edit button and a **move to top level** button.

**Nesting.** Three ways to make a task a subtask: the **Subtask of** picker in the task form, dragging its card onto another card (in List or Board; a card that would take it lights up), or searching for it in the command bar and choosing **Make "…" a subtask of…**. To take it back out: **Subtask of → None**, the move-to-top-level button, dragging it out of its parent onto the list or a Board column, or **Move "…" to top level** in the command bar.

**Rules.**

- Child tasks show only inside their parent, in The Engine's List and Board and on Home's Engine card. The **Fits today?** bar still counts their estimates on their own dates; a parent's estimate is its own work, never a sum.
- Completing a parent ticks its checklist and completes its open child tasks. Unticking it leaves them as they are.
- A repeat that moves on when done ("N days after done") starts its checklist over, unticked, for the next date.
- Deleting a parent keeps its child tasks and moves them back to the top level; its checklist goes with it.

Stored in `tasks.notes`, `tasks.checklist` (JSON) and `tasks.parent_id` ([migration 0006](supabase/migrations/0006_task_notes_subtasks.sql)). The rules live in `src/lib/subtasks.ts` (unit-tested).

## 💤 Snoozing tasks

**Snooze.** Each open, top-level task in The Engine has an alarm clock button, right of the chevron and left of edit and delete. It opens a popover with **Tomorrow**, **This weekend** (the coming Saturday, or next week's when today is a Saturday or Sunday), **Next week** (the coming Monday), **Next month** (the same day, clamped to the end of a shorter month), **Pick a date…** (a calendar from tomorrow onward) and **Someday** (no date). Each preset shows its date.

**What it does.** A snoozed task keeps its own start and end dates. It is hidden until the start of the snooze day on the device clock, or indefinitely for Someday, and is left out of:

- The Engine's List and Board.
- Home's Engine card and its nudges.
- The **Fits today?** bar.
- Due-time notifications.

A snoozed task is never overdue. When it wakes it returns as normal, overdue if its due date has passed. Today's date updates at local midnight and when the window regains focus, so tasks wake without a reload.

**The Snoozed section.** At the bottom of both List and Board, a **Show N snoozed** button (it reads **Hide N snoozed** while open) opens the section on the same 200 ms ease as card expansion. It lists them: dated snoozes soonest first, then a **Someday** group. The button is absent when nothing is snoozed. A snoozed card shows an "Until Mon, Oct 12" or "Someday" chip (click it to change the snooze) and an **Unsnooze** button in place of the snooze button.

**Command bar.** Search for a task and choose **Snooze "…"…**, then a preset or Someday (no date picker there), or **Unsnooze "…"** when it is snoozed.

**Rules.**

- Child tasks follow their parent and cannot be snoozed on their own.
- Completed tasks cannot be snoozed. Completing a snoozed task clears its snooze, and so does an "N days after done" repeat moving to its next date.

Stored in `tasks.snoozed_until` and `tasks.someday` ([migration 0007](supabase/migrations/0007_task_snooze.sql)). The rules live in `src/lib/snooze.ts` (unit-tested).

## 🔽 Sorting and filtering

**Keyboard shortcuts (The Engine).** **V** switches between List and Board, **N** opens the new task form, **C** opens the task categories, and **S** opens Sort & Filter. They are single keys, ignored while typing or with a dialog open.

**Sort & Filter.** A themed button directly right of **Categories** on The Engine's toolbar opens a glass popover (it fades and scales open and closed, like the themed selects). Click outside or press Escape to close it; Escape closes a select inside it first. The button shows the active sort ("· Name ↓") when it is not the default, and a badge with the number of active filters.

**Sort.** Default (open before done, then priority: the old order), Due date, Start date, Priority, Estimate, Name or Created, ascending or descending. Tasks with no estimate or no created date always sort last.

**Filters.** All of them apply together (AND):

- **Name** contains, ignoring case.
- **Category** and **Priority**, as multi-select chips.
- **Estimate** in minutes with ≤, ≥ or =. Tasks with no estimate are left out while it is active.
- **Due:** Any, Today, This week (Mon–Sun), Overdue, or a Custom from–to range. A repeating task counts if one of its occurrences falls in the range.
- **Status:** Hide done, Has checklist, Has notes, Has subtasks.

**Reset** clears the filters and keeps the sort. If the filters hide everything, the page says "No tasks match the filters" with a **Reset filters** link.

**Rules.**

- The sort and filters apply to both List and Board.
- The Overdue group stays on top: oldest first under the Default sort, otherwise in the chosen sort.
- The Snoozed section is not affected.
- In the List, completed tasks are hidden behind a **Show N completed** button (**Hide N completed** while open) at the foot of the list, above the snoozed button. They always group at the bottom, whatever the sort order. The group opens and closes on the same 200 ms ease, stays open when you change the sort or filters, and is not saved across reloads. The button is absent when there are none, or when **Hide done** is on. The Board's Done column is unchanged.
- Filters look only at top-level tasks, and a parent that matches keeps all its subtasks.

Saved per device in `localStorage` (`crystal-os-task-view`). The rules live in `src/lib/taskView.ts` (unit-tested).

## 🍅 Pomodoro and tasks

**Focusing on.** Under Start and Reset, a themed, searchable **Focusing on** picker links the timer to a task. It lists open, non-snoozed tasks (overdue and today first, then by date, priority and name), each with an Overdue, Today or date hint, plus **No task**. It is also a drop target: drag a task card from The Engine's List or Board onto it and it lights with a primary ring ("Drop to focus on this task"). It follows the page theme (the Engine's palette).

**One link, across phases.** The linked task stays through focus and break phases. Changing it mid-focus splits the run: the time so far is logged to the old task (when it is at least a minute, the same rule as Reset) and the clock keeps running for the new one.

**It follows the task list.** Completing the linked task (including a repeating task moving to its next date) or deleting it logs its share and unlinks it, and the timer keeps running. Renaming it updates the name shown and logged, whether the change came from the Engine, the tray or another device. Signing out clears the link.

**Focus mode mutes The Portal.** While a focus phase is running (not paused, not on a break), Portal unread badges are hidden in the sidebar and the Portal navbar, and Portal desktop notifications are not shown. Badges keep updating underneath and come back on pause, Reset or a break.

**The Orbit.** The Focus card gets a donut of focus by task under the daily bars: a slice per task, largest first, with the rest after seven tasks folded into **Other** (an eighth task alone is shown on its own), and unlinked focus as a muted **No task** slice. Hover a slice or its legend row to lift it and see its time, share of focus and session count (for Other, the tasks it holds). Tasks are grouped by id, or by the saved title once the task is deleted. The markdown export gains a **### By task** list ("- Write report: 30 min (75%)").

Runs are saved in `focus_sessions` with `task_id` and `task_title` ([migration 0008](supabase/migrations/0008_focus_task_title.sql)). Before it is applied, the insert retries without `task_title` and The Orbit's history falls back to the old columns. The rules live in `src/lib/pomodoro.ts` and `src/lib/focusTask.ts` (unit-tested).

## 🗄️ Data storage

Tasks, transactions, categories, habits and review history are stored on your device, one JSON file per table, in `data/` under the app config directory (`%APPDATA%\com.crystalos.desktop\` on desktop, the project root in development):

```sql
tasks                (id, name, start_date, start_time, end_date,
                      end_time, priority, category_id, completed, repeat_days,
                      repeat_kind, repeat_weekdays, estimate_minutes,
                      notes, checklist, note_path, parent_id,
                      snoozed_until, someday, created_at)
transactions         (id, name, amount, type, category_id, date,
                      account_id, to_account_id, source_id, receipt_path)
task_categories      (id, name, color)
financial_categories (id, name, color, budget)
task_completions     (id, task_id, title, category_id, completed_at)
focus_sessions       (id, started_at, ended_at, seconds, task_id, task_title)
habits               (id, name, color, position, created_at, archived_at)
habit_checks         (id, habit_id, day)   -- unique (habit_id, day)
accounts             (id, name, opening_balance)
recurring_transactions (id, name, amount, type, category_id, account_id,
                      interval, start_date, next_date)
category_rules       (id, keyword, category_id)
savings_goals        (id, name, target, deadline, account_id, saved)
import_skips         (id, source_id)       -- unique (source_id)
```

The local API (`server/data`) reads and writes them. Deleting a category leaves its tasks intact and uncategorised; deleting a task keeps its child tasks, its completion history and its focus runs. Each write replaces the file through a temporary file, so a crash cannot leave half a file. To back up or move your data, copy the `data` folder.

The SQL files in [`supabase/migrations/`](supabase/migrations) describe the Supabase schema used up to v0.16. They are kept for the one-time import (see [First-run setup](#first-run-setup)) and are not needed for a new install.

---

## 🎯 Key Commands

```bash
npm run dev          # Start dev server (port 8080)
npm run build        # Production build
npm run build:dev    # Development build
npm run preview      # Preview production build (vault + calendar APIs included)
npm run lint         # ESLint check
npm run typecheck    # tsc over src/ and vite.config.ts
npm run test         # Run tests (Vitest) — covers src/ and server/
npm run test:watch   # Watch mode
npm run test:e2e     # Playwright smoke test in Edge (needs E2E_EMAIL / E2E_PASSWORD)
npm run badges       # Refresh the README version and tests badges

npm run dev:desktop   # Native window on the Vite dev server (needs Rust)
npm run build:sidecar # Bundle server/ into src-tauri/binaries/crystal-api-<triple>.exe
npm run build:desktop # Sidecar + web build + Windows installer
npm run build:release # Same, plus the updater signature and latest.json for a GitHub release
```

**CI.** `.github/workflows/ci.yml` runs on every pull request and push to `main`, on Windows: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, then `cargo check --locked` in `src-tauri`. A second job, `e2e`, runs alongside it: `npm run test:e2e` in the runner's Edge, against a throwaway data folder (`test-results/e2e-data`). In CI a failed test is retried once, failures show up as annotations on the run, and the HTML report and traces are uploaded as the `playwright-report` artifact (kept 7 days). Pushing a `v*` tag runs `release.yml` (see [Publishing a release](#packaged-build)).

**Before a release**, run `npm run badges` and `npm run test:e2e`. The smoke test adds and deletes a task, logs and deletes a transaction, and opens every page, failing on any uncaught error or a page that renders nothing. It starts its own Vite server on port 8090 (`E2E_PORT` to change) and uses the Edge that ships with Windows (`E2E_CHANNEL=chrome` or an empty value for Playwright's Chromium). It keeps its rows in `test-results/e2e-data`, apart from your own data. If a run dies between adding and deleting, the next run deletes the leftover `E2E smoke …` rows first.

---

## 🖥️ Desktop App (Tauri)

The same app runs as a native window. The web commands above are unchanged, and none of them need Rust. See [ADR 0001](docs/adr/0001-desktop-shell.md) for the reasoning.

### Prerequisites
- [Rust](https://rustup.rs) (`winget install Rustlang.Rustup`, then `rustup default stable-msvc`)
- Visual Studio 2022 Build Tools with the **Desktop development with C++** workload
- WebView2 (preinstalled on Windows 11)

### Development

```bash
npm run dev:desktop
```

This starts Vite on port 8080 and opens a native window on it. HMR works, and the vault and calendar APIs come from the Vite middleware, the same as in the browser. It reads the repo's `.env.local`.

### Packaged build

```bash
npm run build:desktop
```

This produces an NSIS installer (`Crystal OS_<version>_x64-setup.exe`) in `src-tauri/target/release/bundle/nsis/`. NSIS is the only bundle target; MSI is no longer built. The packaged app has no Vite server. Instead, Tauri runs `crystal-api`, a Node sidecar that serves the same `/api/obsidian` and `/api/calendar` routes on `127.0.0.1:8787` and exits with the app. It is not started at launch: the first `/api/*` request asks Rust to start it (`sidecar_ensure` in `src-tauri/src/sidecar.rs`) and waits until it listens, and a request that cannot connect makes the next one start it again. The vault is read natively on desktop, so only the calendar needs it; the Home calendar card asks for the calendar's status only once the calendar has been connected, so a session that never uses the calendar never starts the sidecar.

**Code signing.** Every binary Tauri bundles (the app, the sidecar and the installer) goes through `scripts/sign-windows.mjs` (`bundle.windows.signCommand` in `src-tauri/tauri.bundle.conf.json`). With no certificate configured it leaves them unsigned and the build still succeeds; Windows SmartScreen then shows "unknown publisher". To sign, set `CRYSTAL_SIGN_THUMBPRINT` to the SHA-1 thumbprint of a code-signing certificate in the Windows certificate store, or `CRYSTAL_SIGN_PFX` and `CRYSTAL_SIGN_PFX_PASSWORD` for a `.pfx` file. `signtool.exe` comes from the Windows SDK (or `SIGNTOOL`), timestamps from DigiCert (or `CRYSTAL_SIGN_TIMESTAMP_URL`). `CRYSTAL_SIGN_REQUIRED=1` makes an unconfigured build fail instead.

**Publishing a release.** The in-app updater reads `latest.json` from the newest GitHub release and installs only an installer signed with the updater key, whose public half is `plugins.updater.pubkey` in `tauri.conf.json`. The private key is not in the repo.

1. Set `TAURI_SIGNING_PRIVATE_KEY` to the private key file's path or contents (and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` if it has one).
2. Run `npm run build:release`. Next to the installer it writes `<installer>.sig` and `latest.json`, with the notes taken from this version's `CHANGELOG.md` section.
3. Create a GitHub release tagged `v<version>` (not a pre-release, so `releases/latest` points at it) and attach the installer and `latest.json`.

Or let CI do steps 1 to 3: bump the version in `package.json`, `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json`, add its CHANGELOG section, and push a `v<version>` tag. `.github/workflows/release.yml` checks the tag matches `package.json`, runs the tests, builds with `npm run build:release`, and creates a **draft** release with the installer and `latest.json` attached. Review it and click **Publish**; the updater ignores drafts. It needs the repository secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the values from your `.env.local`; Vite inlines them into the bundle, and without them the installed app never gets past the splash screen, so the workflow stops if either is missing), `TAURI_SIGNING_PRIVATE_KEY` (the key file's contents) and, if the key has one, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. For a signed installer also add `CRYSTAL_SIGN_PFX_BASE64` (the `.pfx`, base64-encoded) and `CRYSTAL_SIGN_PFX_PASSWORD`; with those set, an unsigned build fails.

**Back up the updater key.** It is `%USERPROFILE%\.tauri\crystal-os.key` (plus its password, if any). Keep a copy somewhere other than this machine, such as a password manager. Losing it means installed copies can no longer update in place; they would need a manual install of a build signed with a new key.

The sidecar reads its server-side settings from the app config directory:

1. Copy `.env.local` to `%APPDATA%\com.crystalos.desktop\.env.local`.
2. Add `http://127.0.0.1:8787/api/calendar/auth/callback` as a second authorized redirect URI on your Google OAuth client, and set `GOOGLE_REDIRECT_URI` to it in that copy.
3. Launch Crystal OS. **Connect** in The Horizon opens Google in your default browser. Once it reports success, switch back to the app.

**Settings.** The gear at the bottom of the sidebar opens **Settings**, which holds every desktop preference: all three global hotkeys, **Launch at login**, the vault folder, and **Install & update**. Each section's header folds it open and closed with a short height animation; which sections are folded is saved in `localStorage` (`crystal-os-settings-collapsed`). Switches, sliders and the fold animation are marked `data-smooth` and keep their short transitions in performance mode, which otherwise makes transitions instant. The palette's **Open Settings** row goes there too. Click the Crystal OS mark at the top of the sidebar to return to **The Pulse** (home) from any page.

**Install & update.** The last panel in Settings keeps Crystal OS current without leaving the app.

- **Update notice.** On every launch the desktop app runs the same check in the background. When a newer release exists, a toast offers **Update now**, which installs it as below; nothing shows when you are up to date or offline.

- **Check for updates.** Asks the newest GitHub release for its `latest.json`. When it is newer than the running build, **Update to vX** downloads the installer, checks its signature against the updater public key, closes Crystal OS (stopping the sidecar, shells and agents first) and runs the installer in passive mode, which opens the app again when it finishes. An installer that fails the signature check is never run. Pre-releases are not offered here; download one below instead.

- **Download an installer.** The panel lists every published release of `joezhuo2/crystal-os` and pre-selects the newest stable one that has a Windows installer attached. **Download** saves it to your Downloads folder with a progress bar, then offers **Show in folder**. Run the installer yourself when you are ready; Crystal OS never installs over itself.
- **Choose a different version.** The dropdown holds every release, each labelled where it matters — `installed`, `newer`, `pre-release`, or `no installer`. Pick an older version to roll back, or a pre-release to try one early. A release with no Windows asset can be selected but not downloaded; build it from source instead.
- **Build the latest from source.** Runs `npm run build:desktop` in a Crystal OS checkout and streams the build log into the panel, with **Stop** to end the whole process tree. It needs Node.js and the Rust toolchain, and takes several minutes. The packaged app ships no source, so **Choose folder** points it at a checkout; the path is saved as `installerSourceDir` in `settings.json` and is rejected if the folder has no `build:desktop` script. Under `dev:desktop` the checkout the binary was compiled in is used automatically.
- **Why it runs in Rust.** `api.github.com` is deliberately absent from the webview's `connect-src`, the webview cannot write to Downloads, and a build has to spawn a process. `installer_reveal` only opens files under the Downloads folder or the checkout's `target` directory, so it cannot be used to browse the disk.

**Terminal.** The terminal icon above Settings opens a PowerShell terminal (PowerShell 7 if installed, otherwise Windows PowerShell) running on a real pseudoconsole, so colours, tab completion, and interactive prompts work. Shells keep running while you switch tabs and are killed when Crystal OS quits.

- **Up to 5 terminals at once.** The strip above the frame has one tab per shell, **+** to open another (disabled at the limit, shown as `n/5`), and **×** to close one. Middle-click also closes a tab. The last terminal cannot be closed. Every shell keeps running in the background; switching tabs never interrupts a command. Coming back to the Terminal page reopens the tab you last used.
- **Split view, up to 4 shells on screen.** Drag a tab over the terminal: the pane under the pointer shows an outline of where it would land. Near an edge it splits that pane in half (left, right, top or bottom); in the middle it takes that pane's place, or swaps with it if the dragged shell is already on screen. Once 4 panes are showing, a fifth tab can only replace one. Each pane has a title bar you can drag to rearrange, and a button that takes it off screen without closing the shell. Drag a divider to resize (double-click resets it to half). Clicking a pane focuses it (Refresh and the header follow the focused pane); clicking a tab that is not on screen puts it in the focused pane. The split comes back when you return to the Terminal page. Layout logic lives in `src/lib/terminalLayout.ts`.
- Shortcuts while a terminal has focus: **Ctrl+Shift+T** new tab, **Ctrl+Shift+W** close tab, **Ctrl+Tab** / **Ctrl+Shift+Tab** next / previous tab. With focus on the tab bar or an empty Terminal page (outside the terminal itself), **T** opens a new tab.
- **Refresh** restarts the selected shell with PATH and the other environment variables read again from the registry. Use it after installing something (`winget`, `npm -g`, an installer) that the terminal does not find yet: a running app keeps the environment it started with, so a plain restart of the shell would not see the change.
- Ctrl+C copies when text is selected and interrupts otherwise; Ctrl+V pastes.
- The shells run in Rust (`src-tauri/src/terminal.rs`) and the view talks to them through `terminal_list`, `terminal_open`, `terminal_attach`, `terminal_restart`, `terminal_close`, `terminal_write`, and `terminal_resize` (`src/lib/terminalNative.ts`). Every command after `terminal_open` takes the shell's `id`; the Rust side enforces the limit of 5.
- **Cascadia Mono is bundled with the app** (`@fontsource/cascadia-mono`), not read from the machine, so the terminal looks the same whether or not Windows Terminal is installed. Only the subsets a shell draws ship: latin, latin-ext, and the box-drawing block TUIs use for borders, in regular and bold. The view waits for the face to load before opening xterm, because xterm measures the character cell once and keeps those metrics for the life of the terminal.
- While the tab is open the window switches to a black, glitching monochrome look. The page title and the sidebar's Crystal OS mark glitch with white and grey ghost copies that are clipped away at rest, so the title stays white when animations are stopped (performance mode, reduced motion, hidden window).

**The Portal.** The orbit icon above Terminal opens **The Portal**, where web apps such as Discord and Instagram run as real pages that you sign in to once. See [ADR 0002](docs/adr/0002-portal-child-webviews.md) for how it works.

- **Connect an app** with **+** in the Portal's navbar: pick a preset (Discord, Instagram, LinkedIn, Spotify, X, Reddit, Gmail, Outlook) or add any `https://` site by name and address. Two presets carry WebView2 limits: Google blocks sign-in from embedded webviews, so Gmail may send you to a real browser for the password step, and Spotify's web player needs Widevine DRM that WebView2 does not ship, so it browses but does not play.
- **Use it like a browser tab.** Click a pill to switch apps (the pages cross-fade). **Back**, **Forward**, **Reload**, and **Open in browser** act on the app on screen. Links to other sites open in your default browser.
- **Organise.** Drag pills to reorder them. Right-click a pill to reload it, return to its home page, open it in the browser, toggle **Keep loaded in background**, **Keep live in background** or **Notify on new messages**, **Sign out…**, or **Remove…**.
- **Sessions.** Each app keeps its cookies and storage in its own folder, `%APPDATA%\com.crystalos.desktop\portal\<app id>\`, so you stay signed in across restarts and apps never share a login. **Sign out** clears that app's cookies and storage; **Remove** deletes its folder too.
- **Loading.** While an app's page loads (first open, **Reload**, **Back to home page**, **Sign out**), the frame shows a skeleton of a web app in the theme's colours with "Loading <app>…". The page appears, fading in, once it has finished loading, or after 20 seconds if it never reports that.
- **Always on.** Apps load the first time you open The Portal after launching Crystal OS, then keep running while you use other tabs. Unread counts from their page titles show on each pill and on the sidebar's Portal icon.
- **Background cost.** An app you are not looking at is throttled — its timers and animations are slowed, but it is not suspended, so its connection stays open and messages still arrive. After 30 seconds off screen it also drops its render caches, and picks them back up when you return to it. Hiding Crystal OS to the tray does both at once, for every app and for Crystal OS's own interface. If an app needs full speed while hidden, for a voice call or a live notification stream, right-click its pill and turn on **Keep live in background**; that costs CPU for as long as it is on, so it is off by default. Toggling it rebuilds that app's page, which does not sign you out.
- **Keep loaded in background** (on by default). Turn it off for an app you only check now and then, and its page is closed once it has been off screen for the **Portal unload delay** (**Settings → Performance**, 60 seconds by default, 0 closes it as soon as you switch away). That frees the app's whole WebView2 process. Reopening it loads it again, still signed in, but anything that lived only in the page is gone: unsent drafts, scroll position, open threads. Its unread badge disappears while it is closed, because a closed page reports no title. Menus and dialogs opened over the Portal never start the countdown, and turning the setting off for an app that is already in the background starts it at once. **Keep live** is greyed out while **Keep loaded** is off.
- **Look.** A warm black hole (cream photon ring, peach and dusty-rose disk) sits blurred behind the page, and the app sits in a glass bezel with a soft peach glow. The navbar, sidebar, dialogs and the Home box take the same cream, peach and rose palette. There is no theme setting.
- **Keyboard shortcuts (desktop).** While a Portal app is on screen: **Ctrl+Tab** cycles to the next app, **Ctrl+Shift+Tab** cycles to the previous one, **Ctrl+W** opens the Remove confirmation, and **Ctrl+R** reloads the active app. They also work while you are typing inside an app page (Windows): the app's webview catches them before the page does. In Crystal OS's own UI they are disabled while a dialog is open or the focus is inside a text field. `Ctrl+R` prevents Tauri's default full-page reload, which would otherwise drop you to the Home tab.
- **Web build.** Browsers refuse to embed these sites in another page, so there the Portal keeps your app list and opens each app in a new tab.
- The app pages draw above Crystal OS's own UI, so menus and dialogs (such as the pill right-click menu or the Quick Add dialog) hide the app while they are open. A still picture of the page stays in its place behind them. The pages get no access to Crystal OS commands. The view talks to Rust through the `portal_*` commands in `src/lib/portalNative.ts`.

**Performance.** **Settings → Performance** has a master switch, four switches and a Blur choice that can each be set alone, six more options, and a Portal setting. All apply at once and are saved in `localStorage`.

- **Performance mode** (off by default) turns the four switches below, from Load views on demand to Still backdrops, on or off together and sets Blur to Off (or back to Full). It reads as on only while all four are on and Blur is Off, so changing one on its own turns it off. A browser that saved the old single flag keeps its four switches on; Blur starts at Full, so the master reads off until you turn it on.
- **Load views on demand**. No view is fetched ahead: each loads the first time you open it. Off, the three views you open most (counted in `localStorage`, `crystal-os:tab-visits`; Engine and Horizon on a fresh install) are fetched one at a time at the first idle moment after Home has settled. The Nebula, Terminal and Portal pages are lazy chunks like the rest; the work they keep running in the background lives in their stores and in Rust, which load with the app.
- **Free cached data sooner**. Data no view is using is dropped after the time chosen in **Free cached data after** (1 to 60 minutes, 1 by default) instead of five. Each query keeps its own `staleTime`, so a view reopened in time shows its data without refetching.
- **Reduce transitions**. Page transitions and CSS animations jump to their end state, and Motion animations drop their movement (loading spinners and the small `data-smooth` controls keep moving). The page backdrops are not touched by this switch.
- **Still backdrops**. The backdrops behind every page (stars, aurora, rain, nebula, terminal static, sparkles, and the image backdrops' animation) hold one frame. Work the Nebula, Terminal and Portal do in the background is never paused by it.
- **Blur** (Full, Reduced or Off). Reduced scales every blur radius down to about a third through the `--blur-scale` CSS variable; Off replaces the frosted glass behind cards, panels and toasts with solid panels. The old Reduce blur switch carries over as Off.
- **Backdrop frame rate** (Full or Half, not part of Performance mode; shown while Still backdrops is off). Half draws the animated backdrops at half their frame rate, at the same motion speed.
- **Background refresh** (on by default, not part of Performance mode). Off, weather, calendar events and travel times stop refreshing while the window is hidden; reminders still fire.
- **Cache calendar events** (on by default, not part of Performance mode). The last Google Calendar events fetched are kept in `localStorage` (`crystal-os:calendar-events-cache`, the 12 most recent ranges), so The Horizon, Home and reminders show them at once on launch while fresh ones load. Off, or disconnecting, deletes the saved copy. The Horizon's **Reconnect** button (next to Disconnect) checks the connection and reloads every event from Google.
- **Still button borders** (not part of Performance mode). The light circling the border of default-theme buttons holds still. Still backdrops stops it too.
- **No card glow** (not part of Performance mode). Default-theme cards stop lighting up around the cursor, and the pointer listener stops writing the glow position.
- **Smooth scrolling** (off by default, not part of Performance mode). The mouse wheel eases each scroll to its stop, in the main window and the island, at the same speed on any refresh rate (`src/lib/smoothScrollAll.ts`). It stays off while the system asks for reduced motion; the Terminal and Portal apps always scroll natively.
- **Unload the command box when closed** (desktop, not part of Performance mode). The command box window is closed each time it is dismissed instead of staying loaded, which frees its memory; it then opens a moment slower.
- **Portal unload delay** (desktop), in seconds: see **Keep loaded in background** above. Arcade games always use it.

Whatever the switches say, hiding the window to the tray or minimising it now stops the backdrop animation loops, freezes CSS animations, and pauses polling (weather refresh, calendar and vault refetches); stale data refetches when the window comes back. Closing the window with its **×** now goes through the same path as the tray and hotkey, so it also trims memory.

**Global hotkeys.** Six combos work from any app:

- `Alt+Space` shows Crystal OS; press it again while the app is in front to hide it, including while you are typing in a Portal app. It does not touch the search bar. Saved as `globalShortcut`.
- `Alt+Shift+Space` shows Crystal OS and opens the search bar over the current page. Saved as `paletteShortcut`.
- `Alt+Shift+H` shows Crystal OS if it is hidden and opens the Home page; if the window is already open it just switches to Home, from any tab. Saved as `homeShortcut`.
- `Alt+Shift+D` turns Do Not Disturb on or off without showing Crystal OS. A toast confirms it while the window is focused; from another app a desktop notification does, even as DND turns on. Saved as `dndShortcut`.
- `Alt+Shift+C` opens the **command box**: a one-line box over whichever app is in front, without showing Crystal OS. `task buy milk` adds a task for today, `focus 25` starts a 25-minute focus (`focus` alone uses the current length), and anything else (or `note …`) is appended to `Inbox.md` in the vault. Enter runs it and the box says what happened; Esc, or clicking away, closes it. Crystal OS has to be running and signed in. Saved as `commandShortcut`.
- `Alt+Shift+I` hides the dynamic island, or brings it back, without taking focus from the app you are in. It does nothing while the island is turned off, and a hidden island comes back the next time Crystal OS starts. Saved as `islandShortcut`.

Change any of them with **Change** in Settings. All are saved in `%APPDATA%\com.crystalos.desktop\settings.json`, and no two can share a combo. If another app already owns one, Crystal OS still starts and shows a toast.

**Keyboard shortcuts.** Inside the app, **J** goes to the next page down the sidebar and **K** to the previous one (in the order set in **Settings → Navigation**, skipping hidden pages), wrapping at the ends. They are ignored while typing in a field or terminal, or while a dialog or menu is open.

**Always ready.** The hotkeys only work while Crystal OS is running, so the app stays running in the tray:

- **Launch at login** is on by default. The first time you open the packaged app it registers itself to start at sign-in with `--hidden`, which keeps the window in the tray until you press a hotkey. Turn it off in Settings; the choice is saved as `launchAtLogin` in `settings.json`. Debug builds (`npm run dev:desktop`) never register.
- **Closing the window hides it to the tray.** Use **Quit Crystal OS** in the tray to exit.
- **One instance.** Opening Crystal OS while it is already running shows the existing window.

**Tray.** Crystal OS adds a gem icon to the system tray (a monochrome template icon in the macOS menu bar). Left-click it on Windows to show or hide the window; right-click for the menu:

- **Show / Hide Crystal OS**
- **Show / Hide dynamic island** — the same as `Alt+Shift+I`.
- **Settings** — shows the window on the Settings page.
- **Toggle privacy mode**, the update status and **Check for updates**
- **Quit Crystal OS**

The tray tooltip shows the Pomodoro countdown. The timer lives in `src/lib/pomodoro.ts`, so it keeps running when you leave the Tasks page and the tooltip and the on-page timer always agree. It counts down from a wall-clock deadline and wakes once a second, timed for the moment the shown second changes. `src/lib/tray.ts` reports every visible change to Rust (`update_tray_pomodoro` in `src-tauri/src/tray.rs`).

### Dynamic island

An optional second window (desktop): a small pill at the top centre of the primary screen that stays above other apps. Turn it on in **Settings → Dynamic island**, where each pill item, tab, warning and sound has its own switch. It is off by default.

- **Pill.** CPU, RAM and GPU rings, the focus timer while it runs, an orb for the most urgent Claude Code session (amber with a count when one needs you), a pinned stock, and short live messages such as "Break time". The pill ignores clicks; hover it to open the panel, and move away to close it. While it is open, drag the pill to move the island; the position is saved as `islandPosition` in `settings.json`. Click the orb to open that chat in Claude Desktop.
- **Home.** A row of icons opens any installed page in Crystal OS. Below it: the next event or task, Claude sessions, the running timer, the pinned stock and recent messages.
- **Claude.** Two Claude Code session cards per page when both fit without scrolling, otherwise one; drop files on a card to add their paths to the message. Each card shows: status, current tool and activity, subagents, time working and waiting, tools used, files edited and context use. A chime plays when a session finishes, needs approval or hits an error; the speaker button mutes them. Click a card to open the chat in Claude Desktop (`claude --desktop --resume`, falling back to a `claude://resume` link). The card and the Home tab answer permission requests (**Allow** / **Deny**) and Claude's questions; the hook waits 30 seconds for an answer, then Claude's own prompt takes over. Messages typed in the card are queued and reach Claude at its next tool call, prompt or stop; the card lists each waiting message, then shows the last one as sent. Tracking needs Claude Code hooks, installed from the **Install hooks** button (they post to `127.0.0.1:47641`, and are refreshed when Crystal OS starts).
- **System.** Usage rings, temperatures, disks, network and battery, and the top processes by CPU, memory, GPU, disk or network, with search. Each row has an End button that asks once more, then ends every process with that name (`island_end_process`); Windows system processes and Crystal OS's own processes are refused.
- **Stocks.** A watchlist with price, change and a graph over 1 day to all time. Pin one ticker to the pill. The watchlist is also saved as `islandStocks` in `settings.json` and restored if WebView storage loses it.
- **Focus.** The Pomodoro timer: click the time while paused to type minutes, search for the task it counts toward, and start, reset or skip.
- **Notes.** Append a tagged note to a vault file. Drop a PDF, PNG or JPG on the tab to attach it: on Save the main window copies it into an `attachments` folder beside the note (`import_vault_file`) and embeds it.

The island window cannot read the main window's data, so the main window sends it snapshots and runs its actions (`src/modules/island/bridge.tsx`). The Rust side is in `src-tauri/src/island/`. It does not hide for fullscreen apps; use `Alt+Shift+I`.

The island is built to cost little while it is only a pill: it refreshes system stats every 5 seconds and warnings every 15 seconds while collapsed (2 and 5 seconds while open), stops refreshing while hidden, reads disk space at most every 90 seconds, and gets Claude Code activity pushed from the hook listener instead of asking for it. The island and the command box load a small page of their own (`lite.html`, `src/lite.tsx`) rather than the whole app.

**Vault.** The desktop app reads your Obsidian vault natively; it does not use `OBSIDIAN_VAULT_PATH` or the sidecar's `/api/obsidian` routes. On first launch, The Archive shows **Choose vault folder**, which opens the system folder picker. The choice is saved as `vaultPath` in `settings.json`; change it later with **Change folder** in Settings.

- **Live updates.** A file watcher (`notify`, debounced 250 ms) emits `vault://changed` whenever a note is added, edited, renamed, or deleted. The one vault listing refetches, plus the open note if it was among the changed files. Edits made in Obsidian show up without a refresh. Only changed notes are re-read.
- **One listing, searched in memory.** Every vault view (The Archive, Home, the command palette, Quick Add, The Orbit) reads the same cached listing. Search and tag filters run over an index built once per listing (plain-text bodies, lowercased fields, counted tags), so typing never walks the vault.
- **Scoped access.** The webview has no fs, shell, or dialog plugin permissions (the Terminal tab runs its shell through its own commands, not the shell plugin). It reaches the vault only through six commands (`get_vault_status`, `pick_vault`, `list_vault`, `read_vault_file`, `write_vault_file`, `watch_vault`), and `src-tauri/capabilities/default.json` allowlists every app command by name. Each path must be a `.md` file inside the picked folder, outside `.obsidian`, `.trash`, `.git`, and `node_modules`.
- **Safe writes.** Quick Add and the note editor write to a temp file and swap it in. Both send the `mtime` they read: if Obsidian saves the note in between, Quick Add redoes the append on top of that edit, and the editor asks whether to keep your version or theirs, instead of overwriting it.
- **When things go wrong.** A saved folder that is gone at startup (renamed, or on an unplugged drive) or unreadable shows a card with **Choose vault folder** and **Retry**; the watcher restarts once the folder is back. A note deleted while open shows **This note is gone** with **Close note**.

Code that behaves differently on desktop goes through `src/lib/platform.ts` (`isDesktop()`, `apiUrl()`, `openExternal()`), so the web bundle never imports Tauri.

---

## 🌌 The Nebula (coding agent)

The Nebula is a coding agent tab in the desktop app. It works inside project folders you choose, keeps a history of chats for each project, and runs on three model tiers. The design, and what the spike established about each engine, are in [ADR 0003](docs/adr/0003-nebula-deepseek-harness.md).

### Setup

1. Install **Node.js 22 or newer**. For the High tier, also install **Claude Code** and sign in: run `claude`, then `/login`.
2. Open **The Nebula** and click **Install DeepSeek Harness**. This installs the pinned `@deepseek-ai/dsh` into `%APPDATA%\com.crystalos.desktop\dsh` once.
3. In **Settings → The Nebula**, paste your **NVIDIA NIM** API key (used by Medium). For Low, make sure OmniRoute is running on `localhost:20128`, and add an **OmniRoute** key only if your OmniRoute needs one.
4. Click **New project**, open or create a folder, and start chatting.

### Tiers

| Tier | Engine | Models |
|------|--------|--------|
| Low | DeepSeek Harness | OmniRoute `auto/coding` |
| Medium | DeepSeek Harness | First available of NIM Kimi K3 → DeepSeek V4 Flash → Nemotron 3 Ultra → OmniRoute `auto/coding` |
| High | Claude Code | The model set in Settings (default `opus`), always on your Anthropic account |

Model ids and endpoints can be edited in Settings. Effort (low to max) and mode (**Auto**, **Manual**, **Plan**) are set per chat in the toolbar. Tier and effort cannot be changed while the agent is working.

The toolbar's **Context** chip shows how full the current model's context window is after its latest step (amber from 70%, red from 90%); hover it for the exact count. Claude Code reports the window size; for DeepSeek Harness models that do not, it shows the token count alone.

The download button between the token chip and the look button saves the open chat to your Obsidian vault as `Nebula/<project>/<chat title> (<id>).md` (`src/lib/harness/chatExport.ts`): frontmatter (`type: nebula-chat`, chat id, project, created and saved dates), then each turn under its speaker with the time, thinking folded into a collapsed callout, tool calls and approvals on one line each, and notices as callouts. Saving again replaces that note with the longer chat. Hover it for the note's path, in the Nebula colours like the rest of the toolbar's hints; it is greyed out until the chat has a message.

**Changes.** After each run in a project folder that is a git repository, a **Changes** pane opens above the chat with every changed file (A added, M modified, D deleted, R renamed, with +/− line counts) and the selected file's diff. **Accept** (✓) marks a file to keep and include in the commit; **Revert** (↶, click twice) puts it back as it is in the last commit, or deletes it if it is new. The commit message is written for you (the chat's title, then a line per file) and can be edited; **Commit** commits only the accepted files, or **Commit all** when none are accepted, leaving any other change in the folder alone. Refresh, collapse, or hide the pane until the next run from its header. Git runs on your computer in the project folder (`src-tauri/src/harness/git.rs`, `src/lib/harness/diffReview.ts`).

### How it works

- **Low and Medium** talk to one `dsh --profile acp` process per project folder over the Agent Client Protocol (`src/lib/harness/acpClient.ts`). Model and effort are set on every turn, and if a model fails before answering, the turn moves on to the next one.
- **High** drives `claude -p` in stream-json mode (`src/lib/harness/claudeStream.ts`). In Manual mode, approval requests arrive as `can_use_tool` control requests and appear as Allow / Deny cards.
- **Skills and MCP servers** are read from `~/.claude/skills`, enabled Claude Code plugins, Claude Desktop, and `~/.claude.json` (`src-tauri/src/harness/discovery.rs`). You can turn individual servers off in Settings.
- **Storage.** Everything is under the app config folder:
  - `harness/state.json`: projects, the chat index, and all-time token totals.
  - `harness/chats/<id>.json`: one transcript per chat, with its token counts and last context reading.
  - `harness/logs/`: engine stderr.

### Safety

- API keys and MCP server environment values never reach the webview. Keys are write-only in Settings.
- Claude Code is launched:
  - without any `ANTHROPIC_*` or `CLAUDE*` variables inherited from Crystal OS;
  - with an override that points it back at api.anthropic.com;
  - with arguments built only from validated enums, ids, and paths.

  `bypassPermissions` is never used.
- Every agent process joins a kill-on-close Windows Job Object. Closing Crystal OS or reloading the page ends the agents and everything they started.
- In Auto mode the agent runs tools inside the project folder without asking. Use Manual to approve each action, or Plan to explore without making changes.

---

## ⌨️ Command Palette

The palette is an overlay over whichever page is open. On desktop one shortcut does both jobs (`Alt+Shift+Space` by default, changed under **Settings → Keyboard shortcuts**): from any app it shows Crystal OS and opens the palette, and while Crystal OS is focused it opens or closes it. On the web, `Cmd/Ctrl + K` opens and closes it (not while typing in the Terminal). The page behind it is lightly blurred and dimmed; `Escape` or a click outside the panel closes it, and focus goes back where it was. It renders inside the page root, so its panel, borders, selection, keys and result icons take the open page's palette (the Portal's and the Nebula's hex palettes are mapped in `.search-overlay` in `index.css`); over The Portal the native webview is swapped for a snapshot while it is open. It filters tasks and transactions locally and searches vault notes server-side (2+ characters, debounced 250 ms), and understands three natural-language prefixes:

| Input | Result |
|-------|--------|
| `add Buy milk` | Creates a task |
| `log 25 for Lunch` | Records an expense |
| `next 5h`, `free:1h<7d` | Finds the next free 5-hour block (`1.5h` and `2 hours` work too; `free:1h<7d` and `find 1h free this week` limit the search to 7 days), today or in the next 14 days, inside the work day set in **Settings → The Engine** and around timed events in the calendar picked in The Horizon. Selecting it opens The Horizon's create-event form on that slot. Without a connected calendar it only looks at the work day |
| *"Add a new event"* | Opens The Horizon's create-event form for today |
| *anything else* | Filters tasks, transactions, vault notes and Settings sections; **Quick Add** is always offered as the first row (after the free block for `next …`) |

Selecting a note result opens it in The Archive.

### Settings sections

Once something is typed, the Settings group lists every section that matches by title or by the settings inside it (`src/lib/settingsSections.ts`): "do not disturb" finds **Settings → Notifications**, "aurora" **Settings → The Atmosphere**. Picking one opens Settings, clears its search box, unfolds the section and keeps it unfolded, scrolls to it and outlines it briefly. Desktop-only sections are offered only in the desktop app.

### Recent

With nothing typed, a **Recent** group above Quick Actions lists the last 8 tasks, vault notes and calendar events you opened, newest first. Opening a task's edit form (from any page), reading a note in The Archive, or opening an event's edit form in The Horizon records it. Picking a recent item reopens it: the task's edit form over the current page, the note in The Archive, or the event's edit form on its day in The Horizon. Deleted tasks drop out and renamed ones show their new name; an event that is no longer on the calendar is dropped with a toast. The list is stored in localStorage per device and per signed-in user (`src/lib/recents.ts`).

### Closing overlays

`Escape` closes whichever overlay is on top — the palette, event form, day panel, task form, transaction drawer, or category manager. Stacked overlays close one per press, and an open select or date popup inside a form closes before the form does. The event form ignores `Escape` while a save is in flight.

---

## 🎨 Customization

### Theming
Edit `tailwind.config.ts` and `src/index.css` for:
- Color palette (CSS variables in `:root` and `.dark`)
- Glassmorphism intensity (`backdrop-blur`, opacity)
- Animation durations (including the `shimmer` keyframe behind `.skeleton-shimmer`)

Native `<select>`, date, and time inputs are replaced app-wide by `src/components/ui/field-controls.tsx`, because the browser's own popups render as OS chrome — a white sheet on Windows/Chrome — through the dark glass theme. Their popups are portalled, so a dialog's overflow or stacking context cannot clip them, and they flip above the trigger when the viewport has no room below. Hovering a row highlights it without scrolling the list; only the keyboard scrolls the highlighted row into view. `overscroll-behavior: none` in `src/index.css` is limited to real scrollers, because a row's truncated label (`overflow: hidden`) is a scroll container too and would otherwise swallow the wheel, so the list scrolls wherever the cursor rests. `ThemedCombobox` adds a search box for long lists such as the city picker. `:root` also sets `color-scheme: dark` so any remaining native chrome (number spinners, scrollbars) stays dark.

### Adding New Views
1. Create the component in `src/components/views/`
2. Add its id to `TabId` and the `tabs` array in `src/components/layout/Navigation.tsx`
3. Add a loader for it to `loaders` in `src/lib/viewLoader.ts`. Every view is a lazy chunk; work that must keep running while the view is closed belongs in a module-level store that `src/pages/Index.tsx` imports, not in the page

Write Tailwind-scanned class names out in full. A class built at runtime, such as `` `tone-${tone}` ``, is purged from the CSS; map values to literal class strings instead (see `TONE_CLASS` in `src/components/ui/glass-tooltip.tsx`).

---

## 📦 Deployment

The vault API needs a Node process. A static host serves the dashboard fine, but The Archive will report the vault as unavailable.

### Vercel (Recommended)
```bash
npm i -g vercel
vercel --prod
```
Set environment variables in the Vercel Dashboard.

### Netlify
```bash
npm run build
# Deploy dist/ folder
```

### Docker
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
EXPOSE 4173
CMD ["npm", "run", "preview", "--", "--host", "0.0.0.0"]
```
Mount your vault into the container and set `OBSIDIAN_VAULT_PATH` to the mount point to keep The Archive working under `preview`.

---

## 📄 License

MIT

# DONE. — End-of-Day Proof of Work App

A production-grade, zero-dependency, zero-backend EOD receipt registry that helps builders focus on backward-looking clarity: *"What did I actually get done today?"*

## Technical Stack & Architecture

- **Vanilla JS (ES2022+) + CSS3 + HTML5**
- **Hash-based Routing:** Routing and DOM rendering are handled entirely by client-side JavaScript (`#today`, `#log`, `#week`, `#insights`).
- **Offline-First Storage:** Local state is saved to `localStorage` under `done_app_data`. Form drafts are auto-saved to temporary draft keys with a 500ms input debounce.
- **Dynamic Hand-Coded SVG Charts:** Custom bar charts, sparklines, progress rings, and heatmap grids are drawn in-line without any external visualization libraries.
- **Performance:** Sub-100ms rendering, zero compilation/bundling steps, and lightweight page transitions.

## Directory Structure

```
done-app/
├── index.html   ← Main application frame, modals, navigation shell, and loading templates
├── style.css    ← Detailed layout and animation catalog built on curated variables
├── app.js       ← Data storage layers, routing, EOD form interaction, and analytics algorithms
└── README.md    ← Setup instructions and architecture guides
```

## Features

- **Progress Ring Receipts:** Fills progressively (0% to 100%) as EOD completions, blocker categories, and notes are filled. Emits a glow ring pulse when fully completed.
- **Log Ledger:** Expandable chronological accordion view of all historical EOD receipts.
- **Insights Pattern Engine:** Algorithmic calculation of productivity stats including:
  - Streak records (calculations walk backwards from current date to ensure streak validity).
  - Power days (best work volume completion frequencies by day of the week).
  - Recurring blocker analysis.
  - Correlation trends of tomorrow-notes length vs subsequent task completion.
- **Settings & Data Portability:** Customize handle name, export core databases as standard JSON files, import existing database JSON exports to merge historical logs, or clear state.
- **Keyboard Navigation Shortcuts:** Navigate and save without mouse interaction:
  - `1`: Today view
  - `2`: Log ledger
  - `3`: Weekly review
  - `4`: Insights panel
  - `Ctrl + Enter`: Instantly finalize & submit EOD receipt (when in Today form)
  - `Esc`: Dismiss open settings panels, modals, and accordion folders
  - `?`: Toggle help shortcuts card overlay

## Setup & Running

No compilation steps are required. Double-click `index.html` or run a local dev server to launch directly in your browser:

```bash
# Optional: Serve locally using python
python -m http.server 8000

# Or using Node:
npx live-server
```

Open `http://localhost:8000` to begin logging.

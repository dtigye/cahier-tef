# Cahier TEF

An offline-first French course for TEF Canada (Phase 1: weeks 1–4, A0 → A1).
Install it from Chrome or Edge on a laptop or phone; it works with no internet.
Progress syncs between devices through a private GitHub repository when online.

- `index.html`, `css/`, `js/`: the app (no build step, no dependencies)
- `js/content.js`: the 28 lessons
- `js/checker.js`: offline French checker for A1 learners
- `js/core.js`: storage, merging and GitHub sync
- `sw.js`: service worker that keeps the app available offline

Fonts: Lora and Source Sans 3, SIL Open Font License (see `fonts/`).

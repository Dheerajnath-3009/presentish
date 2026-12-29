# Presentish
The name lives in `app.config.json` only: change it there and build again.

Offline college attendance tracker. Preact + TypeScript + Vite. No server, no account; data stays in the app's local storage.

- `npm ci`, `npm run dev`, `npm run check`, `npm test`, `npm run build` (output in `docs/`, which GitHub Pages serves)
- `src/core` holds the attendance rules (tested), `src/ui` the screens, `src/platform.ts` everything that touches the phone.

## Putting in a new timetable
`python3 scripts/import-timetables.py SOURCE.json START END LABEL` writes `src/data/timetables.json`.
Set `test` to false there once the timetable is the real one, so the "Test classes for now" line goes away.

## Rules
- Lectures, labs and tutorials are counted separately, each against the target (75% by default). A 2-hour lab is one class.
- percent = present / (present + absent). Cancelled classes and holidays do not count.

## Putting out a new version
Build, commit `docs/` and push to `main`. Phones pick the update up the next time the app is opened online, and show it the time after that. Never change the web address: saved attendance belongs to the address, so a new one starts empty.

The app asks for semester and branch only. If a branch has several batches in the source file, their lab and tutorial times differ and the app starts from the first batch and marks those times as unconfirmed until the student fixes or confirms them.

# Presentish
The name lives in `app.config.json` only: change it there and build again.

Offline college attendance tracker. Preact + TypeScript + Vite. No server, no account; data stays in the app's local storage.

- `npm ci`, `npm run dev`, `npm run check`, `npm test`, `npm run build` (output in `docs/`, which GitHub Pages serves)
- `src/core` holds the attendance rules (tested), `src/ui` the screens, `src/platform.ts` everything that touches the phone.

## Putting in a new timetable
`python3 scripts/import-pdf.py SCHEDULE.pdf ID START END [--end-is-a-guess]` reads the college's lecture schedule PDF (needs pdfplumber) and writes `src/data/timetables.json`. It stops if it can't read a box. New subjects need a name in the script.
Phones keep the classes they were set up with. To move to a new semester, students use Settings > Start a new semester.

- Labs and tutorials printed for one batch or group (BATCH I, C2, G1) use the first one, or the one in `START_GROUP`, and are marked "Check" until the student fixes or confirms the time.
- First-year IMG is split over two sections, so it shows as "IMG with BEE" and "IMG with BMS".
- IMG VIII has two elective hours with several choices, shown as "Elective 1" and "Elective 2".

## Rules
- Lectures, labs and tutorials are counted separately, each against the target (75% by default). A 2-hour lab is one class.
- percent = present / (present + absent). Cancelled classes and holidays do not count.

## Putting out a new version
Build, commit `docs/` and push to `main`. Phones pick the update up the next time the app is opened online, and show it the time after that. Never change the web address: saved attendance belongs to the address, so a new one starts empty.

The app asks for semester and branch only, never the batch.

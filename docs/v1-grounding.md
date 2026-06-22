# v1 grounding dossier (legacy/)

Verbatim facts about the frozen v1 that v2 planning builds on. Extraction only.
Paths are relative to repo root.

## 1. Initiative data model
- Required: non-empty string `id` and `title` — `legacy/api.php:466`.
- Full shape (sample): `id, title, direction, status, start (ISO date|null), end (ISO date|null), comment, dependencies[], history[]` — `docs/inputs/mos-roadmap-q3-q4-2026.json:6`.
- Normalization: invalid direction → "МАКС и рекомендации" (`legacy/app.js:2168`); status inferred `(start && end) ? "Планируется" : "Требует сроков"` (`legacy/app.js:2169`); dates both present or both null, no partials (`legacy/app.js:2159`).
- Limit: max 5000 initiatives — `legacy/api.php:462`.
- Storage: `{ updatedAt: ISO8601, initiatives: [...] }` wrapped behind a PHP 404 prefix in `data/plan.php` — `legacy/api.php:103`.

## 2. Hardcoded timeline window (the cap v2 removes)
- `timelineStart = "2026-06-01"`, `timelineEnd = "2026-12-31"`, totalDays = 214 — `legacy/app.js:5`.
- `timelineHeaderHeight = 72`, `minDuration = 7`, `ZOOM_LEVELS = [4,5.5,7,8.5,10,12,14]` — `legacy/app.js:8`.
- Drag clamps bars to timelineStart/End — `legacy/app.js:1633`.
- Import rejects dates outside bounds — `legacy/app.js:2202`. Inspector date inputs min/max 2026-06-01..2026-12-31 — `legacy/index.html:228`.

## 3. Vertical reorder & drag
- `dragAction = { id, type: move|resize-left|resize-right, startX, startY, originalStart, originalEnd, rowIds[], changed }` — `legacy/app.js:1608`.
- Reorder: 24px threshold, 58px per row, reorders only within visible/filtered rows — `legacy/app.js:1681`.
- Backlog→timeline: `dragBacklogId` set on grip dragstart (`legacy/app.js:941`); drop converts to scheduled with hardcoded 35/42-day duration (`legacy/app.js:1728`).
- NO drop indicator anywhere (the v2 complaint).

## 4. Grid rendering
- Quarter bands hardcoded Q2/Q3/Q4 2026 — `legacy/app.js:987`.
- `monthRanges()` returns 7 months Jun–Dec 2026 — `legacy/app.js:2079`.
- Week ticks every 7 days starting day 7 — `legacy/app.js:1034`.
- Period dividers at hardcoded month/quarter boundaries — `legacy/app.js:1051`.
- Today line hardcoded to "2026-06-05" (snapshot, not real today) — `legacy/app.js:1073`.
- NO weekend/holiday rendering at all.

## 5. Directions (removed in v2)
- 6 directions with `{color, soft}` — `legacy/app.js:16`.
- Filter state `filters.directions` — `legacy/app.js:334`; checkbox UI `legacy/app.js:870`.

## 6. API surface (kept in v2)
- `GET ?action=session`, `POST ?action=login` `{username,password}`, `POST ?action=demo_login` `{password}` — `legacy/api.php:39`.
- `GET ?action=plan` → `{initiatives,updatedAt}`; `POST ?action=plan` `{initiatives}` → `{ok,updatedAt}` — `legacy/api.php:94`.
- `GET ?action=demo_plan` — `legacy/api.php:76`; comments GET/POST — `legacy/api.php:81`.

# AXIS — Architecture Decision Log

Append-only record of major engineering choices (never overwrite older entries).

## 2026-12-26 — ADR-001: Hybrid `localStorage` + `IndexedDB` Persistence
- **Decision:** Store lightweight JSON state (timer config, ascent progress, Kanban cards, theme) in `localStorage`, and store user-uploaded `.mp3`/`.wav`/`.m4a`/`.ogg` blobs in `IndexedDB`.
- **Rejected alternative:** Single `IndexedDB` store for all app data.
- **Why:** Synchronous `localStorage` reads eliminate light/dark theme and timer flicker on load, while `IndexedDB` avoids the ~5 MB `localStorage` quota crash for large audio files.

## 2026-12-26 — ADR-002: Three-Layer Boundaries (`domain/` → `services/` → `components/`) + Wall-Clock Timer
- **Decision:** Keep pure business rules (`timer`, `ascent`, `kanban`, `youtube`) in `src/domain/` with zero React/DOM imports; isolate Web Audio, YouTube IFrame, storage, and PiP in `src/services/`; keep components thin. Drive countdowns from `endsAt - Date.now()` timestamps.
- **Rejected alternative:** Putting timer `setInterval` decrements and audio lifecycles directly inside React `useEffect` hooks.
- **Why:** Pure domain modules test in milliseconds without mocks, audio nodes survive view switches, and wall-clock math stays accurate when browsers throttle background tabs.

## 2026-12-26 — ADR-003: Unified SVG Coordinate Space for Mt. Fuji Maps
- **Decision:** Render both `fuji-light.png` and `fuji-dark.png` inside `<svg viewBox="0 0 1344 756" preserveAspectRatio="xMidYMid slice">` alongside a single shared carved trail `<path>`.
- **Rejected alternative:** Positioning HTML pins via viewport CSS percentages on top of a regular `<img>`.
- **Why:** Under `object-cover` / `slice` cropping across ultra-wide and mobile screens, SVG user-space keeps the raster terrain, animated trail, and station markers locked 1:1 on every aspect ratio.

## 2026-12-26 — ADR-004: Procedural Web Audio + Official YouTube IFrame API (Stripping `list=RD...`)
- **Decision:** Synthesize Rain, Mountain Wind, Vinyl Crackle, Brown Noise, and starter focus loops live with the Web Audio API; embed YouTube through the official IFrame Player API with a 10s script timeout, error-code mapping, and automatic stripping of `list=RD...` auto-mix radio params.
- **Rejected alternative:** Hotlinking third-party MP3 ambient files or embedding raw YouTube radio mix playlists.
- **Why:** Procedural noise loops seamlessly with zero dead links; stripping `RD` radio mixes prevents embed failures while keeping the user's video and start timestamp intact.

## 2026-12-26 — ADR-005: Keep Password Vault Separate from AXIS
- **Decision:** Do not build a password vault inside AXIS; recommend a dedicated audited vault (e.g., Bitwarden or 1Password). Kanban cards only accept optional non-sensitive reference links/notes.
- **Rejected alternative:** Encrypting and storing real passwords in AXIS `localStorage`.
- **Why:** A productivity app that embeds third-party YouTube iframes and uses browser storage is the wrong threat boundary for real credentials; one XSS or cleared cache could leak or wipe passwords.

## 2026-12-30 — ADR-006: Decouple Kanban Board and Focus Timer into Standalone Tools
- **Decision:** Remove `activeTaskId`, `pomodoros`, `LOCK IN` card buttons, and the Lock-In checklist dropdown so the Kanban Board and Focus Timer operate independently. Silently strip legacy `pomodoros` and `activeTaskId` keys when loading `axis.state.v1`.
- **Rejected alternative:** Keeping task-to-timer binding via a Lock-In picker or smaller card icon.
- **Why:** In real use the board and timer were operated separately; removing the unused coupling eliminates loud repeated CTA noise on every card, shrinks card height, and cleanly separates domain boundaries while preserving all saved tasks.

## 2026-12-30 — ADR-007: In-Place `archivedAt` Archive Model + Right Slide-Over `ArchiveDrawer`
- **Decision:** Store archive state as `archivedAt: number | null` on `KanbanTask` inside `tasksById` instead of creating a second array, and render archived tasks newest-first as minimized expandable cards inside a dedicated right slide-over `ArchiveDrawer`.
- **Rejected alternative:** Separate `archivedTasks[]` collection, permanent `CLEAR` delete-only button, or a centered modal/sub-tab.
- **Why:** A single `archivedAt` timestamp makes archiving and restoring lossless `O(1)` field updates with zero data copying and safe legacy defaults (`null`), while the right drawer reuses AXIS's `AudioDrawer` pattern and gives full vertical room for stacked minimized history cards without cluttering the active board.

# AXIS — v1 Spec (Focus Timer, Mt. Fuji Ascent & Kanban)

## Goal
Give a solo maker one calm, monochrome workspace that pairs a drift-free Pomodoro timer, a 3-column Kanban board (`To Do / In Progress / Done`), a 1:1 Light/Dark aerial Mt. Fuji climb map, and distraction-free focus audio (procedural ambient noise, local audio tracks, and resilient YouTube embeds).

## Scope
**Must have**
- Drift-free wall-clock timer with custom Locked-In / Break minutes (`1–180m` / `1–60m`) plus fixed **5m Short Break** and **15m Long Break** presets.
- Mt. Fuji climb engine across 5 stations (`Kawaguchiko 830m → 5th Station 2,305m → 7th Station 2,700m → 8th Station 3,100m → Summit 3,776m`), customizable `2 / 4 / 6 / 8` sessions per summit, lifetime summits counter.
- Adaptive **Light (`#ECEBE6`) / Dark (`#0B0B0B`)** monochrome polarity with matching 1:1 aligned aerial Mt. Fuji maps.
- **Lock-In View**, **Ascent Map View** (with optional **Auto-Reveal on Break**), and **Kanban Board View** (one-click **Lock In** binding to the active timer intention and Pomodoro counter).
- 3-layer Audio: Web Audio ambient mixer (**Rain, Mountain Wind, Vinyl Crackle, Brown Noise** + built-in starter focus loops), local audio file upload persisted in IndexedDB, and resilient YouTube IFrame URL player.
- Inline minimal player, **Spinning Vinyl Pill** & **Dot-Matrix Card** compact widgets, and **Document Picture-in-Picture** pop-out with graceful fallback + Media Session API.

**Out of scope (v1)**
- Accounts, cloud sync, backend servers, password vault (intentionally separated for security), multi-mountain packs, Spotify OAuth.

## Done when (pass/fail)
1. **Timer accuracy & presets:** Given custom Focus/Break durations or fixed 5m Short / 15m Long Break presets, when a background tab sleeps for 60+ seconds, then the countdown snaps to the exact wall-clock remaining second (±1s) and transitions `Focus → Short Break → Long Break` on cycle end.
2. **Ascent progression:** Given `sessionsPerSummit = 4`, when 4 Focus sessions finish, then altitude advances through all 5 Fuji stations (`830m → 3,776m`), trail progress stays bounded in `[0, 1]`, and lifetime `totalSummits` persists in `localStorage`.
3. **Auto-reveal on Break:** Given `autoRevealOnBreak = true`, when a Focus session ends, then the app switches from Lock-In View to Ascent Map View displaying `RESTING AT <STATION>`; when `false`, the current view remains unchanged.
4. **Adaptive Light/Dark polarity:** Default theme is bone-white Light (`#ECEBE6`); toggling switches to obsidian Dark (`#0B0B0B`), persists across reloads, and swaps the Fuji map asset cleanly.
5. **YouTube URL parsing & error handling:** Parsing `watch?v=hS41EWTXtkE&list=RDhS41EWTXtkE&start_radio=1&t=3522s` strips `list=RD...` radio params while keeping `videoId` and `startSeconds = 3522`; invalid URLs, script timeouts (10s), or embed-disabled errors (`101`/`150`) show a plain inline message without crashing or stopping ambient/local audio. `[Prevents external API hangs or blocked videos from breaking focus.]`
6. **Local file validation & safe persistence:** Uploading a non-audio file or oversized file (>150 MB) is rejected with a clear message; corrupt `localStorage` JSON recovers safely to defaults without throwing. `[Prevents bad files or corrupt storage from bricking the app.]`
7. **Ambient Web Audio & PiP fallback:** Rain, Wind, Vinyl Crackle, and Brown Noise toggle and scale cleanly after a user gesture; unsupported Document PiP returns a clean fallback notice instead of throwing.
8. **Kanban flow & Lock In:** Adding a card puts it in `To Do`; clicking **Lock In** moves it to `In Progress`, sets it as the active timer intention, and completing a Focus session increments its Pomodoro count; deleting the active card clears `activeTaskId` without stopping the timer.

*(Safe-by-default note: server validation, auth/access control, DB pagination/indexes, API rate limits, persistent backend jobs, and expiring codes do not apply because v1 is 100% client-side with no backend or auth.)*

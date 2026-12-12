# TubeBear

A lightweight, local-first Firefox Manifest V3 extension that removes YouTube playback friction and AI clutter with zero telemetry.

## Features

* **Ad Skid (SponsorBlock):** Automatically skips `sponsor`, `selfpromo`, and `interaction` segments via the public SponsorBlock API (`sponsor.ajay.app`), with optional `intro` and `outro` toggles and an on-screen skip toast showing what was skipped and why.
* **Miniplayer Killer:** Blocks the miniplayer button and removes docked miniplayer overlays when navigating away from a video.
* **Stop-and-Sit End State:** Forces YouTube autoplay off and holds standalone videos on the final frame upon completion instead of jumping to Up Next or Home, while still allowing progression inside active playlists (`list=...`).
* **Local AI Video Blocker:** Hides videos carrying native synthetic/AI disclosure labels as well as user-configured channels and title/description keywords. Includes a watch-page **Block AI** button, a direct-navigation guard banner (**Watch Anyway** / **Allow Channel**), and a **Block AI Video** / **Block AI Channel** entry in YouTube's own three-dot menu on every feed card and on the player. A right-click on a card or the player shows the same actions, plus **TubeBear Settings**.
* **Feed Cleanup & Local Settings UI:** Hides watched feed items above a configurable progress threshold, optionally redirects Home (`/`) to Subscriptions, and supports JSON export/import of settings and blocklists in `browser.storage.local`.

## Installation & Development

```fish
web-ext lint --ignore-files="README.md" "LICENSE" ".gitignore"
web-ext build --overwrite-dest --ignore-files="README.md" "LICENSE" ".gitignore"
```

## Privacy

TubeBear collects no user analytics or telemetry. Video IDs are sent solely to `https://sponsor.ajay.app/api/skipSegments` when SponsorBlock skipping is enabled; all blocklists and preferences stay locally in `browser.storage.local`.

## License

MIT — Copyright (c) 2026 Aureus K'Tharr

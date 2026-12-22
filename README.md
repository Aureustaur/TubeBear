<div align="center">
  <a id="readme-top"></a>
  <img src="icons/tubebear.svg" alt="TubeBear" width="140" />
  <h1>TubeBear</h1>

  **Local-first YouTube cleanup for Firefox and Chromium. Skips sponsor segments, kills the miniplayer, holds the last frame, and blocks AI videos. No account, no server, no telemetry.**

  [![Version: v2.0.1](https://img.shields.io/badge/Version-v2.0.1-success.svg)](https://github.com/Aureustaur/TubeBear/releases)
  [![Firefox Add-ons](https://img.shields.io/badge/Firefox_Add--ons-Install-FF7139.svg)](https://addons.mozilla.org/en-US/firefox/addon/tubebear/)
  [![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
  [![Platform: Firefox | Chromium](https://img.shields.io/badge/Platform-Firefox_%7C_Chromium-orange.svg)](#install)
  [![Stack: JavaScript | WebExtensions MV3](https://img.shields.io/badge/Stack-JavaScript_%7C_WebExtensions_MV3-red.svg)](#architecture)
  [![Local-First: No Account | No Telemetry](https://img.shields.io/badge/Local--First-No_Account_%7C_No_Telemetry-success.svg)](#privacy)

  [**Releases**](https://github.com/Aureustaur/TubeBear/releases) · [**Report Bug**](https://github.com/Aureustaur/TubeBear/issues) · [**Request Feature**](https://github.com/Aureustaur/TubeBear/issues)

  ---

  [Why TubeBear](#why-tubebear) · [Features](#features) · [Install](#install) · [Side-loading](#side-loading-caveat) · [Build](#build-and-package) · [Settings](#settings) · [Privacy](#privacy) · [Architecture](#architecture) · [Bear Built](#bear-built-ecosystem) · [License](#license)
</div>

---

TubeBear is a small WebExtension that removes the friction of watching YouTube. It skips sponsor reads with the public SponsorBlock API, blocks the miniplayer, stops the autoplay jump at the end of a video, and hides videos that carry an AI label or that you mark as AI by hand. Everything runs in your browser. Settings and block lists stay in `browser.storage.local`.

## Why TubeBear?

A video has three jobs on YouTube: play, sell, and pull you into the next one. TubeBear keeps the first and drops the rest. It has no account, no cloud sync, no analytics, and no AI service of its own. It makes two network requests, and both are off until you turn them on: the SponsorBlock lookup for the video you are watching, and the optional daily AiSList channel blocklist sync.

## Features

- **Ad Skid (SponsorBlock).** Skips paid `sponsor` segments through `sponsor.ajay.app`. `selfpromo`, `interaction`, `intro`, and `outro` are opt-in, so a short merch plug (for example the LTT screwdriver) is not cut out. It skips each segment only once, so a rewind to catch clipped content is not pulled forward again. A minimum segment duration slider (0–60s, default 10s) lets you keep quick in-video mentions intact, and it uses only `skip` actions. A small toast shows what was skipped and its place in the video, for example `TubeBear: Sponsor segment skipped 14:20 to 15:30`. The toast is inside the player, so it also shows in fullscreen.
- **Miniplayer Killer.** Blocks the miniplayer button and removes a docked miniplayer when you leave a video.
- **Player Overlay Hider.** Hides the product and commission card that YouTube puts over the video (the card with a **View** button and an "Earns commission" line), the featured product box, and the older in-player overlay ad boxes. It keeps working while a player menu is open. It is on by default and has one switch in the settings.
- **Stop-and-Sit End State.** Turns autoplay off and holds a standalone video on its last frame instead of jumping to Up Next or the home feed. Videos inside a playlist (`list=...`) still advance, and Mix/Radio queues are opt-in.
- **Local AI Video Blocker.**
  - Hides cards that carry a native synthetic/AI disclosure, plus channels, video IDs, and title/description keywords you add. Channel entries match a name, an `@handle`, or a `UC...` channel ID, so a channel rename does not bypass a block.
  - An optional daily sync adds the community AiSList channel blocklist. It is off by default. Turn it on in the settings; **Sync Now** fetches the list on demand, and the last list stays in the local cache.
  - Adds **Block AI Video** and **Block AI Channel** to the top of YouTube's own three-dot menu on every feed card. On a watch or Shorts page (while a video plays) TubeBear leaves YouTube's menus alone, so they do not close at once.
  - A right-click on a feed card opens the same actions plus **TubeBear Settings**. While a video plays, the page keeps the browser's own right-click menu.
  - The watch page gets a **Block AI** button and a guard banner with **Back to Home**, **Watch Anyway** and **Allow Channel**, so a direct link to a blocked video stops and asks first.
  - The watch page also gets a **Mark AI Safe** button. It moves the channel to the AI-safe list and takes the **Block AI** button away, so the channel is never blocked again.
  - An optional soft mode dims clickbait-style AI titles instead of hiding them.
- **Feed Cleanup.** Hides watched items above a progress threshold and can send the home page (`/`) to Subscriptions.
- **Site Manager.** One settings page for every feature, with a list of every blocked and allowed channel, video ID and keyword, a **Remove** button on each entry, and CSV export and import of the block lists. JSON export and import covers all settings.

## Install

For most people, install TubeBear from [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/tubebear/). Mozilla signs and reviews that copy, and it updates itself. You do not need a developer build or any manual steps.

| Browser | How to install |
| :--- | :--- |
| Firefox 142 and newer | [Firefox Add-ons listing](https://addons.mozilla.org/en-US/firefox/addon/tubebear/) — press **Add to Firefox**, then **Add** |
| Firefox Developer Edition (optional test) | Developer build from this folder — see [Firefox Developer Edition](#firefox-developer-edition-optional) |
| Chrome, Edge, Brave, Vivaldi, Opera, Chromium 88 and newer | Unpacked `tubebear-2.0.1-chrome.zip` — see [Chromium browsers](#chromium-browsers-chrome-edge-brave-vivaldi-opera) |

The release page also holds the two zip files. `SHA256SUMS` holds the checksum of both:

```sh
sha256sum -c SHA256SUMS --ignore-missing
```

### Firefox

**Normal install (recommended for most people):**

1. Open the [TubeBear page on Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/tubebear/).
2. Press **Add to Firefox**, then **Add**.
3. Open YouTube and press the TubeBear button in the toolbar to change settings.

That copy is signed by Mozilla, reviewed, and updates itself when a new version is approved. It works on Firefox Release, Developer Edition, ESR, and Nightly.

### Firefox Developer Edition (optional)

Use this path only when you want to test TubeBear from this folder or from the release zip before a store update. Developer Edition accepts an unsigned add-on.

1. Get the file. Download `tubebear-2.0.1-firefox.zip` from the [v2.0.1 release](https://github.com/Aureustaur/TubeBear/releases/tag/v2.0.1), or build it from the source:

   ```sh
   web-ext build --overwrite-dest --ignore-files="README.md" "LICENSE" ".gitignore" "dist" "scripts"
   ```

   The build writes `web-ext-artifacts/tubebear-2.0.1.zip`.
2. Open `about:config` in Developer Edition and set `xpinstall.signatures.required` to `false`.
3. Open `about:addons`, press the gear button, then **Install Add-on From File…** and pick the zip file.
4. Restart Developer Edition. The add-on stays installed.

To start a fresh test profile from the source with `web-ext` instead, run `web-ext run`. It keeps its own profile and leaves your normal profile and the store copy alone.

For a quick test in any Firefox, open `about:debugging#/runtime/this-firefox`, press **Load Temporary Add-on…**, and pick `manifest.json` from the unzipped file. This temporary copy is gone when the browser closes.

Plain Firefox Release does not allow a permanent unsigned add-on. On Firefox Release, use the [Firefox Add-ons listing](https://addons.mozilla.org/en-US/firefox/addon/tubebear/).

### Chromium browsers (Chrome, Edge, Brave, Vivaldi, Opera)

**Unpacked extension (all Chromium browsers):**

1. Download and unzip `tubebear-2.0.1-chrome.zip`. You get a folder named `tubebear-2.0.1-chrome` with `manifest.json` inside.
2. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`).
3. Turn on **Developer mode**.
4. Press **Load unpacked** and pick that folder.
5. Pin TubeBear to the toolbar. Open YouTube and use the TubeBear button for settings.

Chromium shows a warning that the extension runs in developer mode. The extension also disappears after you remove the folder, and Chromium may ask you to confirm it on each start. Keep the folder in a fixed place, such as your home folder, so the path does not change.

### Side-loading caveat

The Firefox Add-ons copy is signed and reviewed. A Chromium unpacked copy and a manual Firefox load are side-loaded, and that has real effects:

- **No review for a side-loaded file.** Firefox Add-ons and the Chrome Web Store check every published extension. An unpacked or manual file has not been through that check. Read the source or build it yourself if that matters to you. Every file is in this repository.
- **Updates.** The Firefox Add-ons copy updates itself. A Chromium unpacked copy does not: download the new release and repeat the load steps.
- **Firefox Release forgets a temporary add-on.** It is removed when Firefox closes. This is a Firefox rule for unsigned extensions, not a setting.
- **Chromium shows a developer warning.** The browser marks unpacked extensions as developer-mode extensions and may disable them after a browser update. Load it again, or rebuild.
- **YouTube changes break extensions.** A YouTube change can break a feature until a fix ships. The miniplayer, the end-screen, and the three-dot menu are the most likely places to break.

The Firefox Add-ons listing is the only install that updates itself and carries a review.

## Known limits

- **Firefox Release keeps only signed add-ons.** A build from this folder cannot stay installed in Firefox Release. Use the Add-ons copy, or a profile from Firefox ESR, Developer Edition or Nightly with the signature check off.
- **Mozilla signs, and that takes time.** A listed upload waits for review, and that can take days. An unlisted upload normally gets a signature without a human review, but the wait can pass the 15 minute limit of `web-ext sign`. The signed file then appears on the Add-ons page later.
- **Only one version waits on Firefox Add-ons at a time.** A new upload stops while an older version is in review. Wait for approval before the next version.
- **The right-click menu is on cards only.** A feed card gets **Block AI Video**, **Block AI Channel**, **TubeBear Settings** and **Cancel**. The player and the page below it keep YouTube's own right-click menu. This is on purpose: the player needs its own menu for quality and speed.
- **The three-dot menu carries two extra items.** On feed cards and on the watch page, the two TubeBear items sit at the top of YouTube's own menu.
- **A YouTube change can break a feature.** The miniplayer, the end screen, the three-dot menu and the card filter are the most likely places to break, and they stay broken until a fix ships. There is no automated test suite; each release gets a manual pass.
- **A TubeBear button that does nothing shows a bad settings store.** Firefox then drops every settings write, so the click changes nothing and shows no error. Stop Firefox, move the TubeBear storage folder out of the profile, and start again. The default settings come back, and the buttons work.

  ```sh
  PROFILE=$HOME/.mozilla/firefox/<profile-folder>
  UUID=$(grep -o 'tubebear@morninglion.local[^,]*' "$PROFILE/prefs.js" | tail -1 | sed 's/.*local[^:]*://; s/[^0-9a-f-]//g')
  mkdir -p /tmp/tubebear-storage
  mv "$PROFILE/storage/default/moz-extension+++$UUID"* /tmp/tubebear-storage/
  ```

  Start Firefox after that. TubeBear makes the storage folder again on its first write.
- **Chromium is checked for a clean load only.** The YouTube features are developed and tested on Firefox.

## Build and package

Firefox needs `web-ext`. Chromium needs Node.js 20 or newer, and `zip` to make the release file.

```sh
# Firefox: lint and pack tubebear-<version>.zip
web-ext lint --ignore-files="README.md" "LICENSE" ".gitignore" "dist" "scripts"
web-ext build --overwrite-dest --ignore-files="README.md" "LICENSE" ".gitignore" "dist" "scripts"

# Chromium: writes dist/chrome with a service-worker manifest and PNG icons
node scripts/build-chrome.mjs

# Release files for the two browser families
cp web-ext-artifacts/tubebear-2.0.1.zip dist/tubebear-2.0.1-firefox.zip
(cd dist && cp -r chrome tubebear-2.0.1-chrome && zip -qr tubebear-2.0.1-chrome.zip tubebear-2.0.1-chrome)
cd dist && sha256sum tubebear-2.0.1-firefox.zip tubebear-2.0.1-chrome.zip > SHA256SUMS
```

To try the source without packing it:

```sh
web-ext run                                   # fresh test profile
web-ext run --firefox-profile default-release # copy of your own profile, keeps you signed in
```

## Settings

The toolbar button opens the settings page. Settings are saved in `browser.storage.local` and apply to every YouTube tab at once.

- **Ad Skid:** on/off, which SponsorBlock categories to skip, and a minimum segment duration slider (0–60s, default 10s) so quick mentions and merch plugs are left intact (set to `0s` to skip segments of any length). Only `sponsor` is on by default. Upgrade from version 1 moves the old default category set to this one, and upgrade from version 2 moves the old 3s default to 10s, while keeping any custom choices. Each segment is skipped only once per video.
- **Miniplayer and end state:** miniplayer on/off, autoplay off, playlist advance, Mix queues.
- **Player overlays:** hide the product and commission card in the player. On by default.
- **Feed cleanup:** hide watched items, the watched percent threshold, home to Subscriptions.
- **AI Video Blocker:** native label blocking, the optional AiSList daily sync with a **Sync Now** button and cache status, soft mode, description matching, blocked channels (name, `@handle`, or `UC...` channel ID), AI-safe channels, blocked and allowed video IDs with a count and a clear button for each list, and keyword rules.
- **Site Manager:** every saved entry in one place, with a **Remove** button on each one. **Export Block Lists CSV** writes `type,value` rows; **Import Block Lists CSV** adds the rows it does not have yet. Types are `channel-block`, `channel-allow`, `video-block`, `video-allow` and `keyword`.
- **Backup:** export and import the whole configuration as JSON.

## Privacy

TubeBear collects no analytics and no telemetry, and it has no server of its own. When SponsorBlock skipping is on, the extension sends the current video ID to `https://sponsor.ajay.app/api/skipSegments` to fetch its segments. When the optional AiSList sync is on, the background script downloads the public channel blocklist from `https://raw.githubusercontent.com/Override92/AiSList/main/AiSList/aislist_blocklist.txt` and keeps it in local storage. With both features off, TubeBear makes no network request at all. Block lists, keywords, and preferences stay in your browser profile.

## Architecture

| File | Role |
| :--- | :--- |
| `manifest.json` | Manifest V3 for Firefox, with gecko settings and a background script |
| `background.js` | Opens the settings page when the page menu asks for it |
| `modules/config.js` | Defaults, merge, and the schema migration, shared by the content scripts and the settings page |
| `content.js` | Reads settings, applies feed rules, and calls the modules |
| `modules/ad-skid.js` | SponsorBlock lookup, segment skip, skip toast |
| `modules/miniplayer-killer.js` | Miniplayer button and overlay removal |
| `modules/overlay-hider.js` | Hides product, commission and overlay ad boxes inside the player |
| `modules/end-behavior.js` | Autoplay off, countdown cancel, hold the last frame |
| `modules/ai-blocker.js` | Card and watch-page filtering, menus, guard banner |
| `options.html`, `options.js` | Settings page with export and import |
| `scripts/build-chrome.mjs` | Chromium build: service-worker manifest and PNG icons |
| `icons/` | SVG icon for Firefox, PNG sizes for Chromium |

The Chromium build swaps `background.scripts` for `background.service_worker`, points the icons at PNG files, and drops the gecko block. Each script starts with a one-line shim that maps `browser` to `chrome` when only `chrome` exists.

## Testing

There is no automated test suite in this repository. The checks before a release are:

```sh
web-ext lint      # 0 errors, 0 notices, 0 warnings
web-ext build     # packs the Firefox file (add --ignore-files="dist" "scripts")
node scripts/build-chrome.mjs
```

Pushing a `v*` tag runs these checks in GitHub Actions, then attaches the two files and `SHA256SUMS` to the release. The workflow also stops when the tag does not match the manifest version. A failed check ends the run before any file is attached, so a tag cannot publish a broken build. The file is `.github/workflows/release.yml`.

The workflow can also send the release to Firefox Add-ons. Store the API key and secret as repository secrets named `AMO_API_KEY` and `AMO_API_SECRET` (`gh secret set AMO_API_KEY` and `gh secret set AMO_API_SECRET`). With both set, the run uploads the add-on as a listed version and attaches the signed `.xpi` to the release. Review can take longer than the run waits. When that happens the step gives a warning and the run still passes. You can then download the signed file from the add-on page on Firefox Add-ons. Without the secrets, that step is skipped and the rest of the release continues.

After that, a manual pass on YouTube in Firefox: a sponsored video for the skip toast, a video with a product card in the player, a blocked channel for the card filter, the three-dot menu on two cards and on the watch page, the settings gear in fullscreen, a right-click on a card, a right-click on the player and on the page below it, the guard banner, and **Watch Anyway**. Chromium support is new in 1.1.0 and is checked for a clean load; the YouTube features are developed and tested on Firefox.

## Bear Built Ecosystem

TubeBear sits alongside the Bear Built suite of local-first tools, each maintained as an independent repository:

| Application | Focus | Repository |
| :--- | :--- | :--- |
| **TubeBear** | Local-first YouTube cleanup extension for Firefox and Chromium | **This repository** |
| **[Kodiak](https://github.com/Aureustaur/Kodiak)** | Local-first AI task delegation workbench and autonomous desktop orchestrator | `Aureustaur/Kodiak` |
| **[BenchBear](https://github.com/Aureustaur/BenchBear)** | Hardware project wiki, parts inventory, BOMs, and driverless thermal barcode labels | `Aureustaur/BenchBear` |
| **[ImageBear](https://github.com/Aureustaur/ImageBear)** | Raster and vector image editing, text, layer styles, and animation (`editor-core`) | `Aureustaur/ImageBear` |
| **[InkBear](https://github.com/Aureustaur/InkBear)** | Layer-based painting and illustration studio built on `editor-core` | `Aureustaur/InkBear` |
| **[CutBear](https://github.com/Aureustaur/CutBear)** | Sign-vinyl cutting, nesting, preflight, and HP-GL / GP-GL / DMPL plotter output | `Aureustaur/CutBear` |
| **[SliceBear](https://github.com/Aureustaur/SliceBear)** | Deterministic Rust 3D slicer for TOML-described Klipper/Marlin printers | `Aureustaur/SliceBear` |
| **[SyncBear](https://github.com/Aureustaur/SyncBear)** | Strictly RAM-capped multi-provider and local/NAS file synchronization engine | `Aureustaur/SyncBear` |
| **[LaunchBear](https://github.com/Aureustaur/LaunchBear)** | Offline-first Minecraft: Java Edition launcher, CLI and native GUI | `Aureustaur/LaunchBear` |

## License

Copyright © 2026 **Aureus K'Tharr**. Licensed under the **[Apache License, Version 2.0](LICENSE)**.

## Attribution

- Optional community AI channel blocklist data is provided by [Override92/AiSList](https://github.com/Override92/AiSList) under the [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) license. It is fetched at runtime only when enabled by the user and is not bundled in this repository or extension package.

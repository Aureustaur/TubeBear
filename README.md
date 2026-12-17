<div align="center">
  <a id="readme-top"></a>
  <img src="icons/tubebear.svg" alt="TubeBear" width="140" />
  <h1>TubeBear</h1>

  **Local-first YouTube cleanup for Firefox and Chromium. Skips sponsor segments, kills the miniplayer, holds the last frame, and blocks AI videos. No account, no server, no telemetry.**

  [![Version: v1.1.4](https://img.shields.io/badge/Version-v1.1.4-success.svg)](https://github.com/Aureustaur/TubeBear/releases)
  [![Firefox Add-ons](https://img.shields.io/badge/Firefox_Add--ons-Install-FF7139.svg)](https://addons.mozilla.org/firefox/addon/tubebear/)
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

A video has three jobs on YouTube: play, sell, and pull you into the next one. TubeBear keeps the first and drops the rest. It has no account, no cloud sync, no analytics, and no AI service of its own. The only network request it makes is the SponsorBlock lookup for the video you are watching, and only when you leave that feature on.

## Features

- **Ad Skid (SponsorBlock).** Skips paid `sponsor` segments through `sponsor.ajay.app`. `selfpromo`, `interaction`, `intro`, and `outro` are opt-in, so a short merch plug (for example the LTT screwdriver) is not cut out. A small toast shows what was skipped and its place in the video, for example `TubeBear: Sponsor segment skipped 14:20 to 15:30`. The toast is inside the player, so it also shows in fullscreen.
- **Miniplayer Killer.** Blocks the miniplayer button and removes a docked miniplayer when you leave a video.
- **Player Overlay Hider.** Hides the product and commission card that YouTube puts over the video (the card with a **View** button and an "Earns commission" line), the featured product box, and the older in-player overlay ad boxes. It keeps working while a player menu is open. It is on by default and has one switch in the settings.
- **Stop-and-Sit End State.** Turns autoplay off and holds a standalone video on its last frame instead of jumping to Up Next or the home feed. Videos inside a playlist (`list=...`) still advance, and Mix/Radio queues are opt-in.
- **Local AI Video Blocker.**
  - Hides cards that carry a native synthetic/AI disclosure, plus channels, video IDs, and title/description keywords you add.
  - Adds **Block AI Video** and **Block AI Channel** to the top of YouTube's own three-dot menu on every feed card. On a watch or Shorts page (while a video plays) TubeBear leaves YouTube's menus alone, so they do not close at once.
  - A right-click on a feed card opens the same actions plus **TubeBear Settings**. While a video plays, the page keeps the browser's own right-click menu.
  - The watch page gets a **Block AI** button and a guard banner with **Back to Home**, **Watch Anyway** and **Allow Channel**, so a direct link to a blocked video stops and asks first.
  - The watch page also gets a **Mark AI Safe** button. It moves the channel to the AI-safe list and takes the **Block AI** button away, so the channel is never blocked again.
  - An optional soft mode dims clickbait-style AI titles instead of hiding them.
- **Feed Cleanup.** Hides watched items above a progress threshold and can send the home page (`/`) to Subscriptions.
- **Site Manager.** One settings page for every feature, with a list of every blocked and allowed channel, video ID and keyword, a **Remove** button on each entry, and CSV export and import of the block lists. JSON export and import covers all settings.

## Install

Firefox users install TubeBear from [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/tubebear/). That copy is signed, reviewed, and updates itself. Chromium users load it unpacked. The release page also holds a file for each browser family:

| Browser | File or link | Type |
| :--- | :--- | :--- |
| Firefox 142 and newer | [Firefox Add-ons listing](https://addons.mozilla.org/firefox/addon/tubebear/) | Signed add-on, updates itself |
| Firefox, manual load | `tubebear-1.1.4-firefox.zip` | Unsigned file for a temporary add-on or a Developer Edition install |
| Chrome, Edge, Brave, Vivaldi, Opera, Chromium 88 and newer | `tubebear-1.1.4-chrome.zip` | Unpacked extension folder |

`SHA256SUMS` on the release page holds the checksum of both files:

```sh
sha256sum -c SHA256SUMS --ignore-missing
```

### Firefox

**From Firefox Add-ons (recommended):**

1. Open the [TubeBear listing](https://addons.mozilla.org/firefox/addon/tubebear/).
2. Press **Add to Firefox**, then **Add**.
3. Open YouTube and press the TubeBear button in the toolbar to change settings.

The store copy is signed and updates itself when a new version is approved.

**Manual load: temporary add-on (any Firefox, gone when the browser closes):**

1. Download and unzip `tubebear-1.1.4-firefox.zip`. You get a folder with `manifest.json` inside.
2. Open `about:debugging#/runtime/this-firefox`.
3. Press **Load Temporary Add-on…** and pick `manifest.json` inside that folder.
4. TubeBear appears in the list. Open YouTube and press the TubeBear button in the toolbar to change settings.

**Manual load: permanent add-on (Firefox ESR, Developer Edition or Nightly only):**

1. Open `about:config` and set `xpinstall.signatures.required` to `false`.
2. Open `about:addons`, press the gear button, then **Install Add-on From File…** and pick the unzipped `manifest.json`.
3. Restart Firefox. The add-on stays installed.

Plain Firefox Release does not allow a permanent unsigned add-on. Use the store listing, the temporary load, or `web-ext run` from the source, which keeps a separate test profile.

**Local build, kept installed (Firefox ESR, Developer Edition or Nightly):** run `./scripts/install-local.sh` to build this folder and copy it into your Firefox profile. The profile must allow unsigned add-ons: set `xpinstall.signatures.required` to `false` in its `user.js`. A release Firefox refuses the build, and the script stops with a message when that is the case.

The script looks at `profiles.ini` and at every profile folder under `~/.mozilla/firefox`, and it takes the first profile that allows an unsigned build. So a copied profile with the preference off wins over the release profile, and a plain run needs no setting. Set `FIREFOX_PROFILE` only when you want a different profile, for example:

```sh
FIREFOX_PROFILE=/home/you/.mozilla/firefox/your-profile ./scripts/install-local.sh
```

Each build gets its own version number, so Firefox treats it as an update. Quit Firefox and start it again to load it. Run the script again after you change the source.

### Firefox Developer Edition with a copied profile (repeat after a reinstall)

This is the setup to repeat on a new machine or after a reinstall: Firefox Developer Edition, your own data, and TubeBear from this folder. Developer Edition accepts an unsigned build, so it can keep TubeBear.

**1. Install Developer Edition.**

On Arch and CachyOS, use the package:

```sh
sudo pacman -S firefox-developer-edition
firefox-developer-edition --version
```

On other systems, take the tarball from Mozilla and keep it in your home folder. This needs no root:

```sh
cd /tmp
curl -sSL -o dev.tar.xz "https://download.mozilla.org/?product=firefox-devedition-latest-ssl&os=linux64&lang=en-US"
mkdir -p /tmp/dev ~/.local/opt
tar -xf dev.tar.xz -C /tmp/dev
rm -rf ~/.local/opt/firefox-developer-edition
mv /tmp/dev/firefox ~/.local/opt/firefox-developer-edition
~/.local/opt/firefox-developer-edition/firefox --version
```

The steps below use the command `firefox-developer-edition`. If you took the tarball, use the full path `~/.local/opt/firefox-developer-edition/firefox` instead, or put that folder in your `PATH`.

**2. Make a new profile and copy your data.** Quit the Firefox you copy from first, so the databases are complete. Copy the data files, not the whole folder: the cache and the site storage are more than a gigabyte and are not needed.

```sh
SRC=$HOME/.mozilla/firefox/<old-profile>
DST=$HOME/.mozilla/firefox/tubebear-dev.default
mkdir -p "$DST"
for f in places.sqlite favicons.sqlite cookies.sqlite permissions.sqlite cert9.db key4.db \
         pkcs11.txt logins.json prefs.js handlers.json search.json.mozlz4 \
         content-prefs.sqlite formhistory.sqlite; do
  [ -f "$SRC/$f" ] && cp -a "$SRC/$f" "$DST/"
done
cp -a "$SRC/extensions" "$DST/extensions"
```

**3. Allow an unsigned add-on in that profile only:**

```sh
DST=$HOME/.mozilla/firefox/tubebear-dev.default
cat > "$DST/user.js" <<'EOF'
user_pref("xpinstall.signatures.required", false);
user_pref("extensions.autoDisableScopes", 0);
EOF
```

**4. Put the TubeBear build in it:**

```sh
./scripts/install-local.sh
```

The script finds a profile that allows an unsigned build, so it takes the copied profile by itself. If you keep a second profile like that, name this one instead: `FIREFOX_PROFILE=$HOME/.mozilla/firefox/tubebear-dev.default ./scripts/install-local.sh`.

**5. Start it with that profile.** A menu entry saves typing:

```sh
DST=$HOME/.mozilla/firefox/tubebear-dev.default
cat > ~/.local/share/applications/firefox-developer-tubebear.desktop <<EOF
[Desktop Entry]
Type=Application
Name=Firefox Developer Edition (TubeBear)
Exec=firefox-developer-edition --no-remote --profile $DST %u
Icon=firefox-developer-edition
Terminal=false
Categories=Network;WebBrowser;
EOF
chmod +x ~/.local/share/applications/firefox-developer-tubebear.desktop
```

**Checks after the copy.** Run these before you trust the new profile:

```sh
DST=$HOME/.mozilla/firefox/tubebear-dev.default
python3 - "$DST" <<'PY'
import os, sqlite3, sys
profile = sys.argv[1]
c = sqlite3.connect(os.path.join(profile, "places.sqlite"))
print("bookmarks", c.execute("select count(*) from moz_bookmarks").fetchone()[0])
print("history", c.execute("select count(*) from moz_places").fetchone()[0])
c.close()
c = sqlite3.connect(os.path.join(profile, "cookies.sqlite"))
print("cookies", c.execute("select count(*) from moz_cookies").fetchone()[0])
print("sites", c.execute("select count(distinct host) from moz_cookies").fetchone()[0])
PY
```

| Check | Pass when |
| :--- | :--- |
| Bookmarks and history | The two counts match the old profile. No `places.sqlite.corrupt` file appears after the first start. |
| Cookies | The count is not zero, and the sites you use are in the list. |
| Add-ons | `about:addons` shows your old list. TubeBear is in it with its toggle on, and with a warning that TubeBear could not be verified. The card shows the name only, not the version. |
| TubeBear version | `extensions.json` in the new profile shows the build number, for example `1.1.4.797124641`. The last part is the time of the build, so it changes on each install. |
| TubeBear state | The same file shows TubeBear with `"active": true` and `"signedState": 0`. |
| Sign-in | YouTube and one saved login still work. |

The add-on card does not always show the version. Read the version from the profile file:

```sh
DST=$HOME/.mozilla/firefox/tubebear-dev.default
python3 - "$DST" <<'PY'
import json, os, sys
profile = sys.argv[1]
data = json.load(open(os.path.join(profile, "extensions.json")))
for addon in data["addons"]:
    if addon["id"] == "tubebear@morninglion.local":
        print(addon["version"], "| active:", addon["active"], "| signedState:", addon["signedState"])
PY
```

The run on this machine came out like this: 781 bookmarks and 65,188 history rows before and after the first start, no corrupt file, 1,420 cookies on 403 sites, and 20 of 26 add-ons active. The counts grow as you browse, so your own numbers can differ; what matters is that they match before and after the copy.

### Chromium browsers (Chrome, Edge, Brave, Vivaldi, Opera)

**Unpacked extension (all Chromium browsers):**

1. Download and unzip `tubebear-1.1.4-chrome.zip`. You get a folder named `tubebear-1.1.4-chrome` with `manifest.json` inside.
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
cp web-ext-artifacts/tubebear-1.1.4.zip dist/tubebear-1.1.4-firefox.zip
(cd dist && cp -r chrome tubebear-1.1.4-chrome && zip -qr tubebear-1.1.4-chrome.zip tubebear-1.1.4-chrome)
cd dist && sha256sum tubebear-1.1.4-firefox.zip tubebear-1.1.4-chrome.zip > SHA256SUMS
```

To try the source without packing it:

```sh
web-ext run                                   # fresh test profile
web-ext run --firefox-profile default-release # copy of your own profile, keeps you signed in
```

## Settings

The toolbar button opens the settings page. Settings are saved in `browser.storage.local` and apply to every YouTube tab at once.

- **Ad Skid:** on/off and which SponsorBlock categories to skip. Only `sponsor` is on by default. Upgrade from version 1 moves the old default set to this one, but keeps any set you chose yourself.
- **Miniplayer and end state:** miniplayer on/off, autoplay off, playlist advance, Mix queues.
- **Player overlays:** hide the product and commission card in the player. On by default.
- **Feed cleanup:** hide watched items, the watched percent threshold, home to Subscriptions.
- **AI Video Blocker:** native label blocking, soft mode, description matching, blocked channels, AI-safe channels, blocked and allowed video IDs with a count and a clear button for each list, and keyword rules.
- **Site Manager:** every saved entry in one place, with a **Remove** button on each one. **Export Block Lists CSV** writes `type,value` rows; **Import Block Lists CSV** adds the rows it does not have yet. Types are `channel-block`, `channel-allow`, `video-block`, `video-allow` and `keyword`.
- **Backup:** export and import the whole configuration as JSON.

## Privacy

TubeBear collects no analytics and no telemetry, and it has no server of its own. When SponsorBlock skipping is on, the extension sends the current video ID to `https://sponsor.ajay.app/api/skipSegments` to fetch its segments. Turn the feature off and TubeBear makes no network request at all. Block lists, keywords, and preferences stay in your browser profile.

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

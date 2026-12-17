## TubeBear 2.0.0

Install or update from Firefox Add-ons: https://addons.mozilla.org/en-US/firefox/addon/tubebear/

### New Features
- **Opt-in Community AI Blocklist (AiSList):** Added an optional daily sync in Settings (off by default) with a manual **Sync Now** button and local cache status.
- **Channel ID (`UC...`) Blocking:** The AI Video Blocker now matches YouTube channel IDs alongside channel names and `@handles`, so channel rebrands do not bypass blocks.

### Improvements
- **Less Aggressive Ad-Skid (SponsorBlock):**
  - Segments are now skipped only once per video—if you rewind to catch clipped content, TubeBear will not yank you forward again.
  - Ignores sloppy micro-segments under 3 seconds.
  - Filters strictly for `skip` action types.

### Attribution
- Optional community AI channel blocklist data is provided by [Override92/AiSList](https://github.com/Override92/AiSList) under the [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) license. The list is fetched at runtime only when enabled by the user and is not bundled in the extension package.

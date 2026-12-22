// TubeBear settings: defaults, merge, and the schema migration.
// One copy for the content scripts and the settings page, so the rules cannot
// drift apart. Load it before any other TubeBear script.
if (typeof browser === "undefined") globalThis.browser = globalThis.chrome;

(() => {
  const SCHEMA_VERSION = 3;
  // Version 1 skipped these three by default. Version 2 skips paid sponsor
  // reads only, because self-promo segments are often a short merch plug.
  const OLD_DEFAULT_CATEGORIES = "interaction,selfpromo,sponsor";
  // Version 2 defaulted to 3s with no UI control, which still clipped quick
  // in-video mentions. Version 3 raises the default to 10s and exposes a slider.
  const OLD_DEFAULT_MIN_SEGMENT_SEC = 3;

  const DEFAULT_CONFIG = {
    schemaVersion: SCHEMA_VERSION,
    adSkid: {
      enabled: true,
      categories: ["sponsor"],
      minSkipSec: 0.5,
      minSegmentSec: 10,
      endGuardSec: 0.5
    },
    miniplayerKiller: {
      enabled: true,
      removeElement: true
    },
    playerOverlays: {
      enabled: true
    },
    endBehavior: {
      enabled: true,
      disableAutoplay: true,
      allowPlaylists: true,
      allowMixPlaylists: false
    },
    aiBlocker: {
      enabled: true,
      blockNativeDisclosure: true,
      useAiSList: false,
      enableHeuristicBadge: false,
      searchDescriptionForKeywords: false,
      blockedChannels: [],
      allowedChannels: [],
      allowedVideoIds: [],
      blockedVideoIds: [],
      keywordRules: []
    },
    feed: {
      hideWatched: true,
      watchedThresholdPct: 85,
      redirectHomeToSubscriptions: false
    }
  };

  // A stored set of categories that equals the old default is moved to the
  // new default. A set the user chose stays as it is.
  function adSkidConfig(storedAd, storedSchema) {
    const ad = { ...DEFAULT_CONFIG.adSkid, ...(storedAd || {}) };
    const schema = Number(storedSchema) || 1;
    if (schema < 2 && Array.isArray(ad.categories)) {
      if ([...ad.categories].sort().join(",") === OLD_DEFAULT_CATEGORIES) {
        ad.categories = [...DEFAULT_CONFIG.adSkid.categories];
      }
    }
    if (schema < 3 && (storedAd?.minSegmentSec === undefined || Number(ad.minSegmentSec) === OLD_DEFAULT_MIN_SEGMENT_SEC)) {
      ad.minSegmentSec = DEFAULT_CONFIG.adSkid.minSegmentSec;
    }
    const rawMinSeg = ad.minSegmentSec;
    const parsedMinSeg =
      rawMinSeg === null || rawMinSeg === undefined || rawMinSeg === ""
        ? DEFAULT_CONFIG.adSkid.minSegmentSec
        : Number(rawMinSeg);
    ad.minSegmentSec = Number.isFinite(parsedMinSeg)
      ? Math.min(60, Math.max(0, parsedMinSeg))
      : DEFAULT_CONFIG.adSkid.minSegmentSec;
    return ad;
  }

  function mergeConfig(stored) {
    const s = stored || {};
    return {
      schemaVersion: SCHEMA_VERSION,
      adSkid: adSkidConfig(s.adSkid, s.schemaVersion),
      miniplayerKiller: { ...DEFAULT_CONFIG.miniplayerKiller, ...(s.miniplayerKiller || {}) },
      playerOverlays: { ...DEFAULT_CONFIG.playerOverlays, ...(s.playerOverlays || {}) },
      endBehavior: { ...DEFAULT_CONFIG.endBehavior, ...(s.endBehavior || {}) },
      aiBlocker: { ...DEFAULT_CONFIG.aiBlocker, ...(s.aiBlocker || {}) },
      feed: { ...DEFAULT_CONFIG.feed, ...(s.feed || {}) }
    };
  }

  globalThis.LeanYtConfig = { SCHEMA_VERSION, DEFAULT_CONFIG, mergeConfig };
})();

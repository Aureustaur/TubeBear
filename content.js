// TubeBear main coordinator
// Chrome exposes only chrome.*; Firefox has both names.
if (typeof browser === "undefined") globalThis.browser = globalThis.chrome;

(() => {
  const SCHEMA_VERSION = 2;
  // Version 1 skipped these three by default. Version 2 skips paid sponsor
  // reads only, because self-promo segments are often a short merch plug.
  const OLD_DEFAULT_CATEGORIES = "interaction,selfpromo,sponsor";

  const DEFAULT_CONFIG = {
    schemaVersion: SCHEMA_VERSION,
    adSkid: {
      enabled: true,
      categories: ["sponsor"],
      minSkipSec: 0.5,
      endGuardSec: 0.5
    },
    miniplayerKiller: {
      enabled: true,
      removeElement: true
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

  function adSkidConfig(storedAd, storedSchema) {
    const ad = { ...DEFAULT_CONFIG.adSkid, ...(storedAd || {}) };
    const schema = Number(storedSchema) || 1;
    if (schema < SCHEMA_VERSION && Array.isArray(ad.categories)) {
      if ([...ad.categories].sort().join(",") === OLD_DEFAULT_CATEGORIES) {
        ad.categories = [...DEFAULT_CONFIG.adSkid.categories];
      }
    }
    return ad;
  }

  function mergeConfig(stored) {
    const s = stored || {};
    return {
      schemaVersion: SCHEMA_VERSION,
      adSkid: adSkidConfig(s.adSkid, s.schemaVersion),
      miniplayerKiller: { ...DEFAULT_CONFIG.miniplayerKiller, ...(s.miniplayerKiller || {}) },
      endBehavior: { ...DEFAULT_CONFIG.endBehavior, ...(s.endBehavior || {}) },
      aiBlocker: { ...DEFAULT_CONFIG.aiBlocker, ...(s.aiBlocker || {}) },
      feed: { ...DEFAULT_CONFIG.feed, ...(s.feed || {}) }
    };
  }

  window.__leanYtConfig = mergeConfig({});

  async function initConfig() {
    try {
      const stored = await browser.storage.local.get(null);
      window.__leanYtConfig = mergeConfig(stored);
      if (!stored || Number(stored.schemaVersion) !== SCHEMA_VERSION) {
        await browser.storage.local.set(window.__leanYtConfig);
      }
    } catch (_) {
      window.__leanYtConfig = mergeConfig({});
    }
    runAll();
  }

  // Write only on change. Every write feeds the page observer, so a repeat
  // write starts a loop.
  function setFeedHidden(card, hidden) {
    if (hidden) {
      if (card.dataset.tubebearFeedHidden !== "1") card.dataset.tubebearFeedHidden = "1";
      if (card.style.display !== "none") card.style.display = "none";
      return;
    }
    if (card.dataset.tubebearFeedHidden) delete card.dataset.tubebearFeedHidden;
    if (!card.dataset.tubebearAiHidden && card.style.display === "none") {
      card.style.display = "";
    }
  }

  function applyFeedRules(feedCfg) {
    if (!feedCfg) return;
    if (feedCfg.redirectHomeToSubscriptions && window.location.pathname === "/") {
      window.location.replace("/feed/subscriptions");
      return;
    }
    if (feedCfg.hideWatched) {
      const thresh = feedCfg.watchedThresholdPct ?? 85;
      document.querySelectorAll("ytd-rich-item-renderer").forEach((card) => {
        const bar = card.querySelector("#progress");
        const pct = bar ? parseFloat(bar.style.width) : 0;
        const watchedBadge = card.textContent && card.textContent.includes("Watched");
        setFeedHidden(card, Boolean(watchedBadge || (Number.isFinite(pct) && pct >= thresh)));
      });
    } else {
      document.querySelectorAll("[data-tubebear-feed-hidden]").forEach((card) => {
        setFeedHidden(card, false);
      });
    }
  }

  // The player closes its menus when anything else touches its controls.
  // While a player menu is open, the extension stays away. The context menu
  // sits on the page body, not inside the player, so look at the whole page.
  function playerMenuOpen() {
    return Array.from(document.querySelectorAll(".ytp-popup")).some((popup) => {
      const rect = popup.getBoundingClientRect();
      return rect.width > 20 && rect.height > 20;
    });
  }

  let menuTimer = null;

  // Skip a run while a player menu is open, then do one run when it closes, so
  // card hiding, feed cleanup and AI blocking are not left undone.
  function watchMenuClose() {
    if (menuTimer) return;
    menuTimer = setInterval(() => {
      if (playerMenuOpen()) return;
      clearInterval(menuTimer);
      menuTimer = null;
      runAll();
    }, 250);
  }

  function runAll() {
    if (playerMenuOpen()) {
      watchMenuClose();
      return;
    }
    const cfg = window.__leanYtConfig;
    applyFeedRules(cfg.feed);
    window.LeanYTAdSkid?.sync(cfg.adSkid);
    window.LeanYTMiniplayerKiller?.sync(cfg.miniplayerKiller);
    window.LeanYTEndBehavior?.sync(cfg.endBehavior);
    window.LeanYTAIBlocker?.sync(cfg.aiBlocker);
  }

  let debounceTimer = null;
  function scheduleRun() {
    if (debounceTimer) return;
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      runAll();
    }, 150);
  }

  browser.storage.onChanged.addListener(() => {
    initConfig();
  });

  window.addEventListener("yt-navigate-finish", scheduleRun);
  const observer = new MutationObserver(scheduleRun);
  observer.observe(document.documentElement || document.body, {
    childList: true,
    subtree: true
  });

  initConfig();
})();

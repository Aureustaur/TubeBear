// TubeBear main coordinator
// Chrome exposes only chrome.*; Firefox has both names.
if (typeof browser === "undefined") globalThis.browser = globalThis.chrome;

(() => {
  const { SCHEMA_VERSION, mergeConfig } = globalThis.LeanYtConfig;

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

  // A menu counts as open only when a person can see it. YouTube keeps closed
  // popups in the page, some with a real box but no opacity, and counting
  // those as open stopped all TubeBear work on the page.
  function popupShown(popup) {
    const rect = popup.getBoundingClientRect();
    if (rect.width <= 20 || rect.height <= 20) return false;
    const style = getComputedStyle(popup);
    if (style.display === "none" || style.visibility === "hidden") return false;
    if (Number(style.opacity) === 0) return false;
    return popup.getAttribute("aria-hidden") !== "true";
  }

  // The player closes its menus when anything else touches its controls.
  // While a menu is open, the extension stays away. The context menu sits on
  // the page body, not inside the player, so look at the whole page.
  const MENU_SELECTOR = ".ytp-popup, ytd-menu-popup-renderer, ytd-multi-page-menu-renderer, yt-sheet-view-model";

  function playerMenuOpen() {
    return Array.from(document.querySelectorAll(MENU_SELECTOR)).some(popupShown);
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
    const cfg = window.__leanYtConfig;
    applyFeedRules(cfg.feed);
    // Hiding page boxes touches no control, so it runs even while a menu is
    // open. The product card must not wait for a menu to close.
    window.LeanYTOverlayHider?.sync(cfg.playerOverlays);
    if (playerMenuOpen()) {
      watchMenuClose();
      return;
    }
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

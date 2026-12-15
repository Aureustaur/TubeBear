// Stop-and-sit end behavior module (playlist-aware, blocks YouTube autonav countdown & next jump)
if (typeof browser === "undefined") globalThis.browser = globalThis.chrome;

window.LeanYTEndBehavior = (() => {
  function hasActivePlaylist(cfg) {
    if (!cfg || !cfg.allowPlaylists) return false;
    const params = new URLSearchParams(window.location.search);
    const listId = params.get("list");
    if (!listId) return false;
    if (!cfg.allowMixPlaylists && listId.startsWith("RD")) return false;

    const panel = document.querySelector("ytd-playlist-panel-renderer");
    if (!panel || panel.hasAttribute("hidden")) return false;
    const items = panel.querySelectorAll("#items ytd-playlist-panel-video-renderer");
    return items.length > 1;
  }

  // The player closes its own menus on a click on a control. Keep our synthetic
  // click away while one is open. content.js holds back the whole run then;
  // this is the local net. The right-click menu sits on the page body, not
  // inside the player, so look at the whole page. Closed popups do not count:
  // YouTube hides them with opacity or aria-hidden, and a real box then.
  const MENU_SELECTOR = ".ytp-popup, ytd-menu-popup-renderer, ytd-multi-page-menu-renderer, yt-sheet-view-model";

  function popupShown(popup) {
    const rect = popup.getBoundingClientRect();
    if (rect.width <= 20 || rect.height <= 20) return false;
    const style = getComputedStyle(popup);
    if (style.display === "none" || style.visibility === "hidden") return false;
    if (Number(style.opacity) === 0) return false;
    return popup.getAttribute("aria-hidden") !== "true";
  }

  function playerPopupOpen() {
    return Array.from(document.querySelectorAll(MENU_SELECTOR)).some(popupShown);
  }

  function disableAutoplayToggle() {
    if (window.location.pathname !== "/watch") return;
    const toggle = document.querySelector(
      '#movie_player button[data-tooltip-target-id="ytp-autonav-toggle-button"], #movie_player button.ytp-autonav-toggle-button'
    );
    if (!toggle) return;
    const checked = toggle.getAttribute("aria-checked") === "true";
    const pressed = toggle.getAttribute("aria-pressed") === "true";
    if (!checked && !pressed) return;
    if (playerPopupOpen()) return;
    toggle.click();
  }

  function cancelEndscreenCountdown() {
    const cancelBtn = document.querySelector(
      ".ytp-autonav-endscreen-upnext-cancel-button, button.ytp-autonav-endscreen-upnext-button[aria-label*='Cancel' i]"
    );
    if (cancelBtn) {
      cancelBtn.click();
    }
  }

  function holdAtEnd(video, cfg) {
    if (!cfg || !cfg.enabled || hasActivePlaylist(cfg)) return;
    cancelEndscreenCountdown();
    if (!video.paused) {
      video.pause();
    }
    if (Number.isFinite(video.duration) && video.duration > 0.25) {
      const holdPoint = Math.max(0, video.duration - 0.12);
      if (video.currentTime >= video.duration - 0.08) {
        video.currentTime = holdPoint;
      }
    }
  }

  function bindVideoEnd(cfg) {
    const video = document.querySelector("video");
    if (!video || video.dataset.leanytEndBound) return;
    video.dataset.leanytEndBound = "1";

    video.addEventListener("timeupdate", () => {
      const currentCfg = window.__leanYtConfig?.endBehavior;
      if (!currentCfg || !currentCfg.enabled) return;
      if (
        Number.isFinite(video.duration) &&
        video.duration > 1 &&
        video.currentTime >= video.duration - 0.15 &&
        !hasActivePlaylist(currentCfg)
      ) {
        holdAtEnd(video, currentCfg);
      }
    });

    video.addEventListener("ended", () => {
      const currentCfg = window.__leanYtConfig?.endBehavior;
      holdAtEnd(video, currentCfg);
    });
  }

  function sync(cfg) {
    if (!cfg || !cfg.enabled) return;
    if (window.location.pathname !== "/watch") return;
    if (cfg.disableAutoplay) {
      disableAutoplayToggle();
    }
    if (!hasActivePlaylist(cfg)) {
      cancelEndscreenCountdown();
    }
    bindVideoEnd(cfg);
  }

  return { sync };
})();

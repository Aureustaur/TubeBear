// Player overlay hider: removes the product, commission and overlay ad boxes
// that YouTube draws on top of the video.
if (typeof browser === "undefined") globalThis.browser = globalThis.chrome;

window.LeanYTOverlayHider = (() => {
  const STYLE_ID = "tubebear-overlay-hider-style";

  // The "View" card with an "Earns commission" line (suggested action badge),
  // the featured product box, and the older in-player overlay ad boxes.
  const CSS = [
    ".ytp-suggested-action,",
    ".ytp-suggested-action-badge,",
    ".ytp-suggested-action-badge-expanded,",
    ".ytp-featured-product,",
    ".ytp-ad-overlay-container,",
    ".ytp-ad-overlay-slot,",
    ".ytp-ad-text-overlay,",
    ".ytp-ad-image-overlay { display: none !important; }"
  ].join("\n");

  function applyStyle(on) {
    const existing = document.getElementById(STYLE_ID);
    if (!on) {
      if (existing) existing.remove();
      return;
    }
    if (existing) {
      if (existing.textContent !== CSS) existing.textContent = CSS;
      return;
    }
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function sync(cfg) {
    applyStyle(Boolean(cfg && cfg.enabled));
  }

  return { sync };
})();

// Player overlay hider: removes the product, commission and overlay ad boxes
// that YouTube draws on top of the video.
if (typeof browser === "undefined") globalThis.browser = globalThis.chrome;

window.LeanYTOverlayHider = (() => {
  const STYLE_ID = "tubebear-overlay-hider-style";

  // The "View" card with an "Earns commission" line (suggested action badge),
  // the featured product box, and the older in-player overlay ad boxes.
  const ROOT_SELECTOR = [
    ".ytp-suggested-action",
    ".ytp-suggested-action-badge",
    ".ytp-suggested-action-badge-expanded",
    ".ytp-featured-product",
    ".ytp-ad-overlay-container",
    ".ytp-ad-overlay-slot",
    ".ytp-ad-text-overlay",
    ".ytp-ad-image-overlay"
  ];

  // The player id makes these rules outrank the page's own class rules.
  const CSS =
    ROOT_SELECTOR.map((sel) => `#movie_player ${sel}, ${sel}`).join(",\n") +
    " { display: none !important; }";

  const hidden = new Set();

  function hide(el) {
    if (!el || !el.style) return;
    if (
      el.style.getPropertyValue("display") !== "none" ||
      el.style.getPropertyPriority("display") !== "important"
    ) {
      el.style.setProperty("display", "none", "important");
    }
    hidden.add(el);
  }

  function unhideAll() {
    hidden.forEach((el) => {
      if (el.style) el.style.removeProperty("display");
    });
    hidden.clear();
  }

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

  // Hide the boxes by hand too, so a page rule with more weight cannot win.
  // The commission line catches a card that YouTube gave a new class name.
  function hideCards() {
    const root = document.querySelector("#movie_player") || document.documentElement;
    root.querySelectorAll(ROOT_SELECTOR.join(", ")).forEach(hide);
    root.querySelectorAll('[class*="affiliate-disclaimer"]').forEach((mark) => {
      const box =
        mark.closest(".ytp-suggested-action-badge, .ytp-suggested-action, .ytp-featured-product") ||
        mark.parentElement;
      hide(box);
    });
  }

  function sync(cfg) {
    const on = Boolean(cfg && cfg.enabled);
    applyStyle(on);
    if (on) {
      hideCards();
    } else if (hidden.size) {
      unhideAll();
    }
  }

  return { sync };
})();

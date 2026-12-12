// Miniplayer Killer module
if (typeof browser === "undefined") globalThis.browser = globalThis.chrome;

window.LeanYTMiniplayerKiller = (() => {
  function killMiniplayer(cfg) {
    if (!cfg || !cfg.enabled) return;

    const btn = document.querySelector("button.ytp-miniplayer-button");
    if (btn && btn.dataset.leanytBlockedClick !== "1") {
      btn.dataset.leanytBlockedClick = "1";
      btn.addEventListener(
        "click",
        (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          ev.stopImmediatePropagation();
        },
        true
      );
    }

    // YouTube keeps ytd-miniplayer in the page all the time. On a live page it
    // is display:none with no "active" attribute, so open means a real box.
    const mini = document.querySelector("ytd-miniplayer");
    if (!mini) return;
    const rect = mini.getBoundingClientRect();
    const isOpen = mini.hasAttribute("active") || (rect.width > 0 && rect.height > 0);
    if (isOpen) {
      if (cfg.removeElement !== false) {
        mini.remove();
      } else {
        mini.style.display = "none";
      }
    }
  }

  return { sync: killMiniplayer };
})();

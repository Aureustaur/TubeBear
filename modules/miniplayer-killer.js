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

    const mini = document.querySelector("ytd-miniplayer");
    if (mini) {
      if (cfg.removeElement !== false) {
        mini.remove();
      } else {
        mini.style.display = "none";
      }
    }
  }

  return { sync: killMiniplayer };
})();

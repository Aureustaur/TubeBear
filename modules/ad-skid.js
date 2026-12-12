// SponsorBlock Ad Skid module with on-screen skip toast
if (typeof browser === "undefined") globalThis.browser = globalThis.chrome;

window.LeanYTAdSkid = (() => {
  const CACHE = new Map();
  let activeSegments = [];
  let currentVideoId = null;
  let lastToastAt = 0;

  const CATEGORY_LABELS = {
    sponsor: "Sponsor segment skipped",
    selfpromo: "Self-promo segment skipped",
    interaction: "Interaction reminder skipped",
    intro: "Intro segment skipped",
    outro: "Outro / endcard skipped"
  };

  function getVideoId() {
    if (window.location.pathname.startsWith("/shorts/")) {
      const parts = window.location.pathname.split("/").filter(Boolean);
      return parts[1] || null;
    }
    return new URLSearchParams(window.location.search).get("v");
  }

  function clockStamp() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  }

  function showSkipToast(category, skippedSec) {
    const nowMs = Date.now();
    if (nowMs - lastToastAt < 1200) return;
    lastToastAt = nowMs;

    const label = CATEGORY_LABELS[category] || "Ad portion skipped";
    const durText = Number.isFinite(skippedSec) && skippedSec >= 1
      ? ` (${Math.round(skippedSec)}s)`
      : "";

    let toast = document.getElementById("tubebear-skip-toast");
    if (toast) toast.remove();

    toast = document.createElement("div");
    toast.id = "tubebear-skip-toast";
    toast.textContent = `TubeBear: ${label}${durText} `;
    const stamp = document.createElement("span");
    stamp.textContent = `[${clockStamp()}]`;
    stamp.style.cssText = "opacity:0.65;font-weight:500;font-variant-numeric:tabular-nums";
    toast.appendChild(stamp);
    toast.style.cssText = [
      "position:fixed",
      "bottom:74px",
      "left:24px",
      "z-index:2147483647",
      "background:rgba(24,28,34,0.94)",
      "color:#eef4ff",
      "border:1px solid #4ea1ff",
      "border-radius:8px",
      "padding:8px 14px",
      "font-family:system-ui,sans-serif",
      "font-size:14px",
      "font-weight:600",
      "box-shadow:0 6px 20px rgba(0,0,0,0.5)",
      "pointer-events:none",
      "opacity:1",
      "transition:opacity 0.35s ease"
    ].join(";");

    const playerHost = document.querySelector("#movie_player") || document.body;
    if (playerHost && playerHost.id === "movie_player") {
      toast.style.position = "absolute";
      toast.style.bottom = "64px";
      toast.style.left = "16px";
    }
    playerHost.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      setTimeout(() => toast.remove(), 400);
    }, 2600);
  }

  async function loadSegments(videoId, categories) {
    if (!videoId) {
      activeSegments = [];
      return;
    }
    const catKey = [...categories].sort().join(",");
    const cacheKey = `${videoId}::${catKey}`;
    if (CACHE.has(cacheKey)) {
      activeSegments = CACHE.get(cacheKey);
      return;
    }
    try {
      const params = new URLSearchParams({ videoID: videoId });
      for (const cat of categories) {
        params.append("category", cat);
      }
      const url = `https://sponsor.ajay.app/api/skipSegments?${params.toString()}`;
      const res = await fetch(url);
      if (!res.ok) {
        activeSegments = [];
        return;
      }
      const data = await res.json();
      const parsed = Array.isArray(data)
        ? data
            .filter((item) => Array.isArray(item.segment) && item.segment.length >= 2)
            .map((item) => ({
              start: item.segment[0],
              end: item.segment[1],
              category: item.category || "sponsor"
            }))
        : [];
      CACHE.set(cacheKey, parsed);
      activeSegments = parsed;
    } catch (_) {
      activeSegments = [];
    }
  }

  function skipIfNeeded(video, cfg) {
    if (!video || !activeSegments.length || Number.isNaN(video.currentTime)) return;
    const now = video.currentTime;
    const minSkip = cfg.minSkipSec ?? 0.5;
    const endGuard = cfg.endGuardSec ?? 0.5;
    const maxTarget = Number.isFinite(video.duration) && video.duration > endGuard
      ? video.duration - endGuard
      : null;

    for (const seg of activeSegments) {
      const { start, end, category } = seg;
      if (now >= start && now < end - minSkip) {
        const target = maxTarget !== null ? Math.min(end, maxTarget) : end;
        if (target > now) {
          const jumped = target - now;
          video.currentTime = target;
          showSkipToast(category, jumped);
        }
        break;
      }
    }
  }

  function bindVideo(cfg) {
    const video = document.querySelector("video");
    if (!video) return;
    if (!video.dataset.leanytAdSkidBound) {
      video.dataset.leanytAdSkidBound = "1";
      const handler = () => {
        if (window.__leanYtConfig?.adSkid?.enabled) {
          skipIfNeeded(video, window.__leanYtConfig.adSkid);
        }
      };
      video.addEventListener("timeupdate", handler);
      video.addEventListener("seeked", handler);
    }
    if (cfg.enabled) {
      skipIfNeeded(video, cfg);
    }
  }

  async function sync(cfg) {
    if (!cfg || !cfg.enabled) return;
    if (window.location.pathname !== "/watch" && !window.location.pathname.startsWith("/shorts/")) return;
    const vid = getVideoId();
    if (vid !== currentVideoId) {
      currentVideoId = vid;
      await loadSegments(vid, cfg.categories || ["sponsor", "selfpromo", "interaction"]);
    }
    bindVideo(cfg);
  }

  return { sync };
})();

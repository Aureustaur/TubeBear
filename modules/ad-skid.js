
// SponsorBlock Ad Skid module with on-screen skip toast
if (typeof browser === "undefined") globalThis.browser = globalThis.chrome;

window.LeanYTAdSkid = (() => {
  const CACHE = new Map();
  let activeSegments = [];
  let skippedUuids = new Set();
  let currentVideoId = null;
  let currentCatKey = "";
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

  function formatClock(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const hours = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return hours > 0 ? `${hours}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`;
  }

  function showSkipToast(category, startSec, endSec) {
    const nowMs = Date.now();
    if (nowMs - lastToastAt < 1200) return;
    lastToastAt = nowMs;

    const label = CATEGORY_LABELS[category] || "Ad portion skipped";
    const rangeText = Number.isFinite(startSec) && Number.isFinite(endSec)
      ? ` ${formatClock(startSec)} to ${formatClock(endSec)}`
      : "";

    let toast = document.getElementById("tubebear-skip-toast");
    if (toast) toast.remove();

    toast = document.createElement("div");
    toast.id = "tubebear-skip-toast";
    toast.textContent = `TubeBear: ${label}${rangeText}`;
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

    const playerHost = document.fullscreenElement || document.querySelector("#movie_player");
    if (playerHost) {
      toast.style.position = "absolute";
      toast.style.bottom = "64px";
      toast.style.left = "16px";
    }
    (playerHost || document.body).appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      setTimeout(() => toast.remove(), 400);
    }, 3500);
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
            .filter(
              (item) =>
                Array.isArray(item.segment) &&
                item.segment.length >= 2 &&
                (!item.actionType || item.actionType === "skip")
            )
            .map((item) => ({
              uuid: item.UUID || `${item.segment[0]}-${item.segment[1]}`,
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
    const defaultMinSeg = globalThis.LeanYtConfig?.DEFAULT_CONFIG?.adSkid?.minSegmentSec ?? 10;
    const rawMinSeg = cfg.minSegmentSec;
    const minSegment =
      rawMinSeg !== null && rawMinSeg !== undefined && rawMinSeg !== "" && Number.isFinite(Number(rawMinSeg))
        ? Math.max(0, Number(rawMinSeg))
        : defaultMinSeg;
    const endGuard = cfg.endGuardSec ?? 0.5;
    const maxTarget = Number.isFinite(video.duration) && video.duration > endGuard
      ? video.duration - endGuard
      : null;

    for (const seg of activeSegments) {
      const { uuid, start, end, category } = seg;
      if (skippedUuids.has(uuid)) continue;
      if (end - start < minSegment) continue;

      if (now >= start && now < end - minSkip) {
        const target = maxTarget !== null ? Math.min(end, maxTarget) : end;
        if (target > now) {
          skippedUuids.add(uuid);
          video.currentTime = target;
          showSkipToast(category, start, end);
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
    const configured = cfg.categories;
    const fallback = globalThis.LeanYtConfig?.DEFAULT_CONFIG?.adSkid?.categories;
    const categories = Array.isArray(configured) && configured.length ? configured : fallback || [];
    const catKey = [...categories].sort().join(",");
    if (vid !== currentVideoId || catKey !== currentCatKey) {
      if (vid !== currentVideoId) {
        currentVideoId = vid;
        skippedUuids = new Set();
      }
      currentCatKey = catKey;
      if (categories.length) {
        await loadSegments(vid, categories);
      } else {
        activeSegments = [];
      }
    }
    bindVideo(cfg);
  }

  return { sync };
})();


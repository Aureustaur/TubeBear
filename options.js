// Chrome exposes only chrome.*; Firefox has both names.
if (typeof browser === "undefined") globalThis.browser = globalThis.chrome;

const DEFAULT_CONFIG = {
  schemaVersion: 1,
  adSkid: {
    enabled: true,
    categories: ["sponsor", "selfpromo", "interaction"],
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

function parseLines(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function formatLines(arr) {
  return Array.isArray(arr) ? arr.join("\n") : "";
}

function setStatus(message) {
  const status = document.getElementById("status");
  status.textContent = message;
  setTimeout(() => {
    if (status.textContent === message) {
      status.textContent = "";
    }
  }, 2500);
}

function mergeConfig(stored) {
  const s = stored || {};
  return {
    schemaVersion: 1,
    adSkid: { ...DEFAULT_CONFIG.adSkid, ...(s.adSkid || {}) },
    miniplayerKiller: { ...DEFAULT_CONFIG.miniplayerKiller, ...(s.miniplayerKiller || {}) },
    endBehavior: { ...DEFAULT_CONFIG.endBehavior, ...(s.endBehavior || {}) },
    aiBlocker: { ...DEFAULT_CONFIG.aiBlocker, ...(s.aiBlocker || {}) },
    feed: { ...DEFAULT_CONFIG.feed, ...(s.feed || {}) }
  };
}

function updateAllowedVideoCount(ids) {
  const count = Array.isArray(ids) ? ids.length : 0;
  document.getElementById("allowedVideosCount").textContent = `${count} saved`;
}

function updateBlockedVideoCount(ids) {
  const count = Array.isArray(ids) ? ids.length : 0;
  document.getElementById("blockedVideosCount").textContent = `${count} saved`;
}

function populateForm(cfg) {
  document.getElementById("adSkidEnabled").checked = Boolean(cfg.adSkid.enabled);
  const activeCats = new Set(cfg.adSkid.categories || []);
  document.querySelectorAll(".sb-cat").forEach((cb) => {
    cb.checked = activeCats.has(cb.value);
  });

  document.getElementById("miniplayerEnabled").checked = Boolean(cfg.miniplayerKiller.enabled);
  document.getElementById("endBehaviorEnabled").checked = Boolean(cfg.endBehavior.enabled);
  document.getElementById("disableAutoplay").checked = Boolean(cfg.endBehavior.disableAutoplay);
  document.getElementById("allowPlaylists").checked = Boolean(cfg.endBehavior.allowPlaylists);
  document.getElementById("allowMixPlaylists").checked = Boolean(cfg.endBehavior.allowMixPlaylists);

  document.getElementById("hideWatched").checked = Boolean(cfg.feed.hideWatched);
  document.getElementById("redirectHome").checked = Boolean(cfg.feed.redirectHomeToSubscriptions);
  document.getElementById("watchedThreshold").value = cfg.feed.watchedThresholdPct ?? 85;

  document.getElementById("aiEnabled").checked = Boolean(cfg.aiBlocker.enabled);
  document.getElementById("blockNativeDisclosure").checked = Boolean(cfg.aiBlocker.blockNativeDisclosure);
  document.getElementById("enableHeuristicBadge").checked = Boolean(cfg.aiBlocker.enableHeuristicBadge);
  document.getElementById("searchDescription").checked = Boolean(cfg.aiBlocker.searchDescriptionForKeywords);
  document.getElementById("blockedChannels").value = formatLines(cfg.aiBlocker.blockedChannels);
  document.getElementById("allowedChannels").value = formatLines(cfg.aiBlocker.allowedChannels);
  document.getElementById("allowedVideoIds").value = formatLines(cfg.aiBlocker.allowedVideoIds);
  document.getElementById("blockedVideoIds").value = formatLines(cfg.aiBlocker.blockedVideoIds);
  updateAllowedVideoCount(cfg.aiBlocker.allowedVideoIds);
  updateBlockedVideoCount(cfg.aiBlocker.blockedVideoIds);
  document.getElementById("keywordRules").value = formatLines(cfg.aiBlocker.keywordRules);
}

function collectFormConfig(existing) {
  const selectedCats = Array.from(document.querySelectorAll(".sb-cat:checked")).map((cb) => cb.value);
  const threshold = Math.min(100, Math.max(10, Number(document.getElementById("watchedThreshold").value) || 85));
  const allowedVideoIds = parseLines(document.getElementById("allowedVideoIds").value);
  const blockedVideoIds = parseLines(document.getElementById("blockedVideoIds").value);

  return {
    schemaVersion: 1,
    adSkid: {
      ...existing.adSkid,
      enabled: document.getElementById("adSkidEnabled").checked,
      categories: selectedCats
    },
    miniplayerKiller: {
      ...existing.miniplayerKiller,
      enabled: document.getElementById("miniplayerEnabled").checked
    },
    endBehavior: {
      ...existing.endBehavior,
      enabled: document.getElementById("endBehaviorEnabled").checked,
      disableAutoplay: document.getElementById("disableAutoplay").checked,
      allowPlaylists: document.getElementById("allowPlaylists").checked,
      allowMixPlaylists: document.getElementById("allowMixPlaylists").checked
    },
    feed: {
      ...existing.feed,
      hideWatched: document.getElementById("hideWatched").checked,
      redirectHomeToSubscriptions: document.getElementById("redirectHome").checked,
      watchedThresholdPct: threshold
    },
    aiBlocker: {
      ...existing.aiBlocker,
      enabled: document.getElementById("aiEnabled").checked,
      blockNativeDisclosure: document.getElementById("blockNativeDisclosure").checked,
      enableHeuristicBadge: document.getElementById("enableHeuristicBadge").checked,
      searchDescriptionForKeywords: document.getElementById("searchDescription").checked,
      blockedChannels: parseLines(document.getElementById("blockedChannels").value),
      allowedChannels: parseLines(document.getElementById("allowedChannels").value),
      allowedVideoIds,
      blockedVideoIds,
      keywordRules: parseLines(document.getElementById("keywordRules").value)
    }
  };
}

async function loadSettings() {
  const stored = await browser.storage.local.get(null);
  populateForm(mergeConfig(stored));
}

async function saveSettings() {
  const existing = mergeConfig(await browser.storage.local.get(null));
  const next = collectFormConfig(existing);
  await browser.storage.local.set(next);
  updateAllowedVideoCount(next.aiBlocker.allowedVideoIds);
  updateBlockedVideoCount(next.aiBlocker.blockedVideoIds);
  setStatus("Saved.");
}

async function clearAllowedVideos() {
  document.getElementById("allowedVideoIds").value = "";
  updateAllowedVideoCount([]);
  const existing = mergeConfig(await browser.storage.local.get(null));
  const next = {
    ...existing,
    aiBlocker: {
      ...existing.aiBlocker,
      allowedVideoIds: []
    }
  };
  await browser.storage.local.set(next);
  setStatus("Allowed video IDs cleared.");
}

async function clearBlockedVideos() {
  document.getElementById("blockedVideoIds").value = "";
  updateBlockedVideoCount([]);
  const existing = mergeConfig(await browser.storage.local.get(null));
  const next = {
    ...existing,
    aiBlocker: {
      ...existing.aiBlocker,
      blockedVideoIds: []
    }
  };
  await browser.storage.local.set(next);
  setStatus("Blocked video IDs cleared.");
}

async function exportJson() {
  const existing = mergeConfig(await browser.storage.local.get(null));
  const current = collectFormConfig(existing);
  const blob = new Blob([JSON.stringify(current, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "tubebear-settings.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  setStatus("Exported tubebear-settings.json.");
}

async function importJsonFile(ev) {
  const file = ev.target.files?.[0];
  if (!file) return;
  try {
    const raw = await file.text();
    const parsed = JSON.parse(raw);
    const merged = mergeConfig(parsed);
    await browser.storage.local.set(merged);
    populateForm(merged);
    setStatus("Imported settings.");
  } catch (_) {
    setStatus("Invalid JSON file.");
  } finally {
    ev.target.value = "";
  }
}

async function resetDefaults() {
  await browser.storage.local.set(DEFAULT_CONFIG);
  populateForm(DEFAULT_CONFIG);
  setStatus("Defaults restored.");
}

document.getElementById("saveBtn").addEventListener("click", saveSettings);
document.getElementById("resetBtn").addEventListener("click", resetDefaults);
document.getElementById("clearAllowedVideosBtn").addEventListener("click", clearAllowedVideos);
document.getElementById("clearBlockedVideosBtn").addEventListener("click", clearBlockedVideos);
document.getElementById("exportJsonBtn").addEventListener("click", exportJson);
document.getElementById("importJsonBtn").addEventListener("click", () => {
  document.getElementById("importJsonFile").click();
});
document.getElementById("importJsonFile").addEventListener("change", importJsonFile);
document.getElementById("openFullTabBtn").addEventListener("click", () => {
  browser.runtime.openOptionsPage();
});
loadSettings();

// Chrome exposes only chrome.*; Firefox has both names.
if (typeof browser === "undefined") globalThis.browser = globalThis.chrome;

// Defaults and the schema migration come from the shared module.
const { SCHEMA_VERSION, DEFAULT_CONFIG, mergeConfig } = globalThis.LeanYtConfig;

const MANAGED_LISTS = [
  { key: "blockedChannels", label: "Blocked channels", type: "channel-block" },
  { key: "allowedChannels", label: "AI-safe channels", type: "channel-allow" },
  { key: "blockedVideoIds", label: "Blocked video IDs", type: "video-block" },
  { key: "allowedVideoIds", label: "Allowed video IDs", type: "video-allow" },
  { key: "keywordRules", label: "Blocked keywords", type: "keyword" }
];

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

const COUNTED_LISTS = [
  { key: "blockedVideoIds", box: "blockedVideoIds", count: "blockedVideosCount" },
  { key: "allowedVideoIds", box: "allowedVideoIds", count: "allowedVideosCount" },
  { key: "allowedChannels", box: "allowedChannels", count: "allowedChannelsCount" }
];

const savedCounts = { blockedVideoIds: 0, allowedVideoIds: 0, allowedChannels: 0 };

function setSavedCounts(aiBlocker) {
  COUNTED_LISTS.forEach((list) => {
    savedCounts[list.key] = listValues({ aiBlocker }, list.key).length;
  });
}

// The count follows the box. Lines typed but not saved change the number,
// and the text then shows both numbers so the difference is clear.
function updateListCounts() {
  COUNTED_LISTS.forEach((list) => {
    const el = document.getElementById(list.count);
    if (!el) return;
    const box = document.getElementById(list.box);
    const draft = box ? parseLines(box.value).length : 0;
    const saved = savedCounts[list.key] || 0;
    el.textContent = draft === saved ? `${saved} saved` : `${draft} in the box, ${saved} saved`;
  });
}

function listValues(cfg, key) {
  const value = cfg?.aiBlocker?.[key];
  return Array.isArray(value) ? value : [];
}

// One row per saved entry, with a Remove button. The textareas stay the
// place to add or edit entries; this view is for taking one out.
function renderSiteManager(cfg) {
  const host = document.getElementById("siteManager");
  host.textContent = "";
  MANAGED_LISTS.forEach((list) => {
    const values = listValues(cfg, list.key);
    const group = document.createElement("div");
    group.className = "manager-group";

    const title = document.createElement("h3");
    title.textContent = `${list.label} (${values.length} saved)`;
    group.appendChild(title);

    if (!values.length) {
      const empty = document.createElement("div");
      empty.className = "manager-empty";
      empty.textContent = "Nothing here.";
      group.appendChild(empty);
    } else {
      const box = document.createElement("div");
      box.className = "manager-list";
      values.forEach((value) => {
        const row = document.createElement("div");
        row.className = "manager-item";
        const text = document.createElement("span");
        text.textContent = value;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "secondary";
        remove.textContent = "Remove";
        remove.addEventListener("click", () => removeManagedEntry(list.key, value));
        row.appendChild(text);
        row.appendChild(remove);
        box.appendChild(row);
      });
      group.appendChild(box);
    }
    host.appendChild(group);
  });
}

async function removeManagedEntry(key, value) {
  const existing = mergeConfig(await browser.storage.local.get(null));
  const kept = listValues(existing, key).filter((item) => String(item) !== String(value));
  const cfg = { ...existing, aiBlocker: { ...existing.aiBlocker, [key]: kept } };
  await browser.storage.local.set(cfg);

  // Keep what the user typed. Take the removed line out of its own box only,
  // and leave every other box alone.
  const box = document.getElementById(key);
  if (box) {
    box.value = parseLines(box.value)
      .filter((line) => line !== String(value))
      .join("\n");
  }
  if (key in savedCounts) savedCounts[key] = kept.length;
  updateListCounts();
  renderSiteManager(cfg);
  setStatus(`Removed ${value}.`);
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function listsToCsv(cfg) {
  const lines = ["type,value"];
  MANAGED_LISTS.forEach((list) => {
    listValues(cfg, list.key).forEach((value) => {
      lines.push(`${list.type},${csvCell(value)}`);
    });
  });
  return `${lines.join("\n")}\n`;
}

function clampMinSegmentSec(value) {
  const fallback = DEFAULT_CONFIG.adSkid.minSegmentSec;
  if (value === null || value === undefined || value === "") return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? Math.min(60, Math.max(0, num)) : fallback;
}

function updateMinSegmentLabel(val) {
  const sec = clampMinSegmentSec(val);
  const label = document.getElementById("minSegmentSecValue");
  const slider = document.getElementById("minSegmentSec");
  const text = sec === 0 ? "0s (all)" : `${sec}s`;
  if (label) label.textContent = text;
  if (slider) slider.setAttribute("aria-valuetext", text);
}

function populateForm(cfg) {
  document.getElementById("adSkidEnabled").checked = Boolean(cfg.adSkid.enabled);
  const activeCats = new Set(cfg.adSkid.categories || []);
  document.querySelectorAll(".sb-cat").forEach((cb) => {
    cb.checked = activeCats.has(cb.value);
  });
  const minSegmentSec = clampMinSegmentSec(cfg.adSkid.minSegmentSec);
  document.getElementById("minSegmentSec").value = String(minSegmentSec);
  updateMinSegmentLabel(minSegmentSec);

  document.getElementById("miniplayerEnabled").checked = Boolean(cfg.miniplayerKiller.enabled);
  document.getElementById("endBehaviorEnabled").checked = Boolean(cfg.endBehavior.enabled);
  document.getElementById("disableAutoplay").checked = Boolean(cfg.endBehavior.disableAutoplay);
  document.getElementById("allowPlaylists").checked = Boolean(cfg.endBehavior.allowPlaylists);
  document.getElementById("allowMixPlaylists").checked = Boolean(cfg.endBehavior.allowMixPlaylists);

  document.getElementById("hidePlayerOverlays").checked = Boolean(cfg.playerOverlays.enabled);
  document.getElementById("hideWatched").checked = Boolean(cfg.feed.hideWatched);
  document.getElementById("redirectHome").checked = Boolean(cfg.feed.redirectHomeToSubscriptions);
  document.getElementById("watchedThreshold").value = cfg.feed.watchedThresholdPct ?? 85;

  document.getElementById("aiEnabled").checked = Boolean(cfg.aiBlocker.enabled);
  document.getElementById("blockNativeDisclosure").checked = Boolean(cfg.aiBlocker.blockNativeDisclosure);
  document.getElementById("useAiSList").checked = Boolean(cfg.aiBlocker.useAiSList);
  document.getElementById("enableHeuristicBadge").checked = Boolean(cfg.aiBlocker.enableHeuristicBadge);
  document.getElementById("searchDescription").checked = Boolean(cfg.aiBlocker.searchDescriptionForKeywords);
  document.getElementById("blockedChannels").value = formatLines(cfg.aiBlocker.blockedChannels);
  document.getElementById("allowedChannels").value = formatLines(cfg.aiBlocker.allowedChannels);
  document.getElementById("allowedVideoIds").value = formatLines(cfg.aiBlocker.allowedVideoIds);
  document.getElementById("blockedVideoIds").value = formatLines(cfg.aiBlocker.blockedVideoIds);
  document.getElementById("keywordRules").value = formatLines(cfg.aiBlocker.keywordRules);
  setSavedCounts(cfg.aiBlocker);
  updateListCounts();
  renderSiteManager(cfg);
}

function collectFormConfig(existing) {
  const selectedCats = Array.from(document.querySelectorAll(".sb-cat:checked")).map((cb) => cb.value);
  const minSegmentSec = clampMinSegmentSec(document.getElementById("minSegmentSec").value);
  const threshold = Math.min(100, Math.max(10, Number(document.getElementById("watchedThreshold").value) || 85));
  const allowedVideoIds = parseLines(document.getElementById("allowedVideoIds").value);
  const blockedVideoIds = parseLines(document.getElementById("blockedVideoIds").value);

  return {
    schemaVersion: SCHEMA_VERSION,
    adSkid: {
      ...existing.adSkid,
      enabled: document.getElementById("adSkidEnabled").checked,
      categories: selectedCats,
      minSegmentSec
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
    playerOverlays: {
      ...existing.playerOverlays,
      enabled: document.getElementById("hidePlayerOverlays").checked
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
      useAiSList: document.getElementById("useAiSList").checked,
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
  setSavedCounts(next.aiBlocker);
  updateListCounts();
  renderSiteManager(next);
  setStatus("Saved.");
}

async function clearAllowedChannels() {
  const existing = mergeConfig(await browser.storage.local.get(null));
  const next = { ...existing, aiBlocker: { ...existing.aiBlocker, allowedChannels: [] } };
  await browser.storage.local.set(next);
  populateForm(next);
  setStatus("AI-safe channels cleared.");
}

async function exportCsv() {
  const existing = mergeConfig(await browser.storage.local.get(null));
  const current = collectFormConfig(existing);
  const blob = new Blob([listsToCsv(current)], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "tubebear-blocklists.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  setStatus("Exported tubebear-blocklists.csv.");
}

async function importCsvFile(ev) {
  const file = ev.target.files?.[0];
  if (!file) return;
  try {
    const rows = parseCsv(await file.text());
    const byType = new Map(MANAGED_LISTS.map((list) => [list.type, list]));
    const existing = mergeConfig(await browser.storage.local.get(null));
    const ai = { ...existing.aiBlocker };
    let added = 0;

    rows.forEach((row, index) => {
      const type = String(row[0] || "").trim().toLowerCase();
      const value = String(row[1] || "").trim();
      if (!value || (index === 0 && type === "type")) return;
      const list = byType.get(type);
      if (!list) return;
      const current = listValues(existing, list.key);
      if (current.some((item) => String(item).toLowerCase() === value.toLowerCase())) return;
      ai[list.key] = [...(Array.isArray(ai[list.key]) ? ai[list.key] : []), value];
      added++;
    });

    if (!added) {
      setStatus("No new rows in that CSV.");
      return;
    }
    const cfg = { ...existing, aiBlocker: ai };
    await browser.storage.local.set(cfg);
    populateForm(cfg);
    setStatus(`Imported ${added} rows.`);
  } catch (_) {
    setStatus("Invalid CSV file.");
  } finally {
    ev.target.value = "";
  }
}

async function clearAllowedVideos() {
  document.getElementById("allowedVideoIds").value = "";
  const existing = mergeConfig(await browser.storage.local.get(null));
  const next = {
    ...existing,
    aiBlocker: {
      ...existing.aiBlocker,
      allowedVideoIds: []
    }
  };
  await browser.storage.local.set(next);
  savedCounts.allowedVideoIds = 0;
  updateListCounts();
  setStatus("Allowed video IDs cleared.");
}

async function clearBlockedVideos() {
  document.getElementById("blockedVideoIds").value = "";
  const existing = mergeConfig(await browser.storage.local.get(null));
  const next = {
    ...existing,
    aiBlocker: {
      ...existing.aiBlocker,
      blockedVideoIds: []
    }
  };
  await browser.storage.local.set(next);
  savedCounts.blockedVideoIds = 0;
  updateListCounts();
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
document.getElementById("minSegmentSec").addEventListener("input", (ev) => {
  updateMinSegmentLabel(ev.target.value);
});
document.getElementById("clearAllowedVideosBtn").addEventListener("click", clearAllowedVideos);
document.getElementById("clearBlockedVideosBtn").addEventListener("click", clearBlockedVideos);
COUNTED_LISTS.forEach((list) => {
  document.getElementById(list.box).addEventListener("input", updateListCounts);
});
document.getElementById("clearAllowedChannelsBtn").addEventListener("click", clearAllowedChannels);
document.getElementById("exportCsvBtn").addEventListener("click", exportCsv);
document.getElementById("importCsvBtn").addEventListener("click", () => {
  document.getElementById("importCsvFile").click();
});
document.getElementById("importCsvFile").addEventListener("change", importCsvFile);
document.getElementById("exportJsonBtn").addEventListener("click", exportJson);
document.getElementById("importJsonBtn").addEventListener("click", () => {
  document.getElementById("importJsonFile").click();
});
document.getElementById("importJsonFile").addEventListener("change", importJsonFile);
document.getElementById("openFullTabBtn").addEventListener("click", () => {
  browser.runtime.openOptionsPage();
});
loadSettings();


async function refreshAiSListStatus() {
  const el = document.getElementById("aislistStatus");
  if (!el) return;
  const { aislistCache } = await browser.storage.local.get("aislistCache");
  if (aislistCache && Array.isArray(aislistCache.channelIds)) {
    const dt = aislistCache.lastUpdated ? new Date(aislistCache.lastUpdated).toLocaleDateString() : "unknown";
    el.textContent = `${aislistCache.channelIds.length.toLocaleString()} channels (updated ${dt})`;
  } else {
    el.textContent = "Not synced";
  }
}

function bindAiSListControls() {
  const btn = document.getElementById("syncAiSListBtn");
  const statusEl = document.getElementById("aislistStatus");
  if (btn && !btn.dataset.bound) {
    btn.dataset.bound = "1";
    btn.addEventListener("click", async () => {
      if (statusEl) statusEl.textContent = "Syncing...";
      btn.disabled = true;
      try {
        const res = await browser.runtime.sendMessage({ type: "SYNC_AISLIST", force: true });
        if (res && res.ok) {
          await refreshAiSListStatus();
        } else if (statusEl) {
          statusEl.textContent = `Sync failed (${res?.error || "network error"})`;
        }
      } catch (err) {
        if (statusEl) statusEl.textContent = `Sync failed (${err})`;
      } finally {
        btn.disabled = false;
      }
    });
  }
  refreshAiSListStatus();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bindAiSListControls);
} else {
  bindAiSListControls();
}

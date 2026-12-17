
// TubeBear background worker: options page + daily AiSList sync
if (typeof browser === "undefined") globalThis.browser = globalThis.chrome;

const AISLIST_URL =
  "https://raw.githubusercontent.com/Override92/AiSList/main/AiSList/aislist_blocklist.txt";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

async function syncAiSList(force = false) {
  const { aislistCache } = await browser.storage.local.get("aislistCache");
  const now = Date.now();

  if (
    !force &&
    aislistCache &&
    Array.isArray(aislistCache.channelIds) &&
    now - (aislistCache.lastUpdated || 0) < ONE_DAY_MS
  ) {
    return { ok: true, cached: true, count: aislistCache.channelIds.length, lastUpdated: aislistCache.lastUpdated };
  }

  try {
    const res = await fetch(AISLIST_URL, { cache: "no-store" });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };

    const text = await res.text();
    const idSet = new Set();
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/\b(UC[a-zA-Z0-9_-]{22})\b/);
      if (match) idSet.add(match[1]);
    }

    const channelIds = Array.from(idSet);
    const nextCache = { channelIds, count: channelIds.length, lastUpdated: now };
    await browser.storage.local.set({ aislistCache: nextCache });

    return { ok: true, cached: false, count: channelIds.length, lastUpdated: now };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

browser.runtime.onMessage.addListener((msg) => {
  if (!msg) return undefined;
  if (msg.type === "OPEN_OPTIONS") {
    return browser.runtime.openOptionsPage();
  }
  if (msg.type === "SYNC_AISLIST") {
    return syncAiSList(Boolean(msg.force));
  }
  return undefined;
});


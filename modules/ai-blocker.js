// Local AI Video Blocker module
if (typeof browser === "undefined") globalThis.browser = globalThis.chrome;

window.LeanYTAIBlocker = (() => {
  const NATIVE_PHRASES = [
    "altered or synthetic content",
    "made with ai",
    "synthetic media",
    "ai-generated"
  ];

  const CARD_SELECTOR = [
    "ytd-rich-item-renderer",
    "ytd-rich-grid-media",
    "ytd-rich-grid-slim-media",
    "ytd-video-renderer",
    "ytd-compact-video-renderer",
    "ytd-grid-video-renderer",
    "ytd-reel-item-renderer",
    "yt-lockup-view-model"
  ].join(", ");

  const BLOCK_ITEM_STYLE =
    "display:block;width:100%;text-align:left;background:#2b1919;color:#ffd6d6;border:1px solid #7d2c2c;border-radius:6px;padding:8px 10px;cursor:pointer;font-weight:600;";
  const SETTINGS_ITEM_STYLE =
    "display:block;width:100%;text-align:left;background:#232830;color:#d6e4ff;border:1px solid #39424e;border-radius:6px;padding:7px 10px;margin-top:6px;cursor:pointer;font-weight:600;";
  const CANCEL_ITEM_STYLE =
    "display:block;width:100%;text-align:left;background:transparent;color:#9aa4b2;border:0;border-radius:6px;padding:6px 10px;cursor:pointer;";
  const ITEM_STYLES = { block: BLOCK_ITEM_STYLE, settings: SETTINGS_ITEM_STYLE, cancel: CANCEL_ITEM_STYLE };
  const MENU_ITEM_ATTR = "data-tubebear-menu-item";

  let activeMenu = null;
  let aislistSet = new Set();
  let aislistInitDone = false;

  async function loadAiSListCache() {
    try {
      const { aislistCache } = await browser.storage.local.get("aislistCache");
      const ids = Array.isArray(aislistCache?.channelIds) ? aislistCache.channelIds : [];
      aislistSet = new Set(ids);
    } catch (_) {
      aislistSet = new Set();
    }
  }

  browser.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.aislistCache) {
      const ids = Array.isArray(changes.aislistCache.newValue?.channelIds)
        ? changes.aislistCache.newValue.channelIds
        : [];
      aislistSet = new Set(ids);
    }
  });

  function extractChannelIdFromCard(card) {
    const link = card.querySelector("a[href*='/channel/UC']");
    if (link) {
      const m = (link.getAttribute("href") || "").match(/\/channel\/(UC[a-zA-Z0-9_-]{22})/);
      if (m) return m[1];
    }
    const d = card.data || card.__data?.data || card.polymerController?.data;
    const runs =
      d?.longBylineText?.runs ||
      d?.shortBylineText?.runs ||
      d?.ownerText?.runs ||
      [];
    for (const r of runs) {
      const bid = r?.navigationEndpoint?.browseEndpoint?.browseId;
      if (typeof bid === "string" && bid.startsWith("UC")) return bid;
    }
    return "";
  }

  // While a video plays, YouTube's menus and the browser's right-click menu
  // stay as they are. TubeBear adds its items on feed and search pages only,
  // because edits to a menu on the watch page closed it at once.
  function isPlayingPage() {
    return window.location.pathname === "/watch" || window.location.pathname.startsWith("/shorts/");
  }

  function findCardFromNode(node) {
    let el = node && node.nodeType === 1 ? node : node?.parentElement;
    let depth = 0;
    while (el && depth < 30) {
      if (el.matches && el.matches(CARD_SELECTOR)) return el;
      if (el === document.body || el === document.documentElement) return null;
      el = el.parentElement;
      depth++;
    }
    return null;
  }

  function removeContextMenu() {
    if (activeMenu) {
      activeMenu.remove();
      activeMenu = null;
    }
  }

  // A right click on the main player belongs to YouTube. The hover preview
  // over a feed card is a player too, but that card keeps the TubeBear menu.
  function inMainPlayer(node) {
    const el = node && node.nodeType === 1 ? node : node?.parentElement;
    if (!el || !el.closest) return false;
    if (el.closest("#inline-preview-player, ytd-video-preview")) return false;
    return Boolean(el.closest("#movie_player, ytd-player, #player-container-outer, #player-container"));
  }

  // The hover preview player covers the picture but is not a child of the
  // card, so a right click on the picture gives the player as the target.
  // Look through the stack at the pointer and take the first card in it.
  // Stop at the main player, so a click on it never reaches a card behind.
  function findCardAtPoint(ev) {
    if (typeof document.elementsFromPoint !== "function") return null;
    const stack = document.elementsFromPoint(ev.clientX || 0, ev.clientY || 0) || [];
    for (const node of stack) {
      if (inMainPlayer(node)) return null;
      const card = findCardFromNode(node);
      if (card) return card;
    }
    return null;
  }

  function getLatestAiConfig(fallbackCfg) {
    return window.__leanYtConfig?.aiBlocker || fallbackCfg || {};
  }

  function normalizeVideoId() {
    if (window.location.pathname.startsWith("/shorts/")) {
      const parts = window.location.pathname.split("/").filter(Boolean);
      return parts[1] || null;
    }
    return new URLSearchParams(window.location.search).get("v");
  }

  const VIDEO_LINK_SELECTOR = 'a[href*="/watch?v="], a[href*="/shorts/"]';

  function videoIdFromLink(link) {
    try {
      const parsedUrl = new URL(link.href || link.getAttribute("href") || "", window.location.origin);
      const vid = parsedUrl.searchParams.get("v");
      if (vid) return vid;
      if (parsedUrl.pathname.startsWith("/shorts/")) {
        return parsedUrl.pathname.split("/").filter(Boolean)[1] || null;
      }
    } catch (_) {}
    return null;
  }

  // View-model cards sometimes hold an empty href, but the thumbnail image
  // still carries the video id: i.ytimg.com/vi/<id>/...
  function videoIdFromThumb(card) {
    const img = card.querySelector('img[src*="/vi/"], img[src*="/vi_webp/"]');
    if (!img) return null;
    const found = (img.src || "").match(/\/(?:vi|vi_webp)\/([\w-]{11})\//);
    return found ? found[1] : null;
  }

  function findVideoId(card) {
    const link = card.querySelector(VIDEO_LINK_SELECTOR);
    const fromCard = (link && videoIdFromLink(link)) || videoIdFromThumb(card);
    if (fromCard) return fromCard;
    // Some view models keep the title link on the outer card, not inside it.
    const outer = card.parentElement ? card.parentElement.closest(CARD_SELECTOR) : null;
    if (!outer) return null;
    const outerLink = outer.querySelector(VIDEO_LINK_SELECTOR);
    return (outerLink && videoIdFromLink(outerLink)) || videoIdFromThumb(outer);
  }

  function extractCardMeta(card) {
    const vid = findVideoId(card);

    const channelEl = card.querySelector(
      [
        "ytd-channel-name a",
        "ytd-channel-name",
        "#channel-name a",
        "#channel-name",
        ".yt-content-metadata-view-model__metadata-row a[href^='/@']",
        "a[href^='/@']"
      ].join(", ")
    );
    const channelText = channelEl ? (channelEl.textContent || "").trim() : "";

    let channelHandle = "";
    const handleLink = card.querySelector("a[href^='/@']");
    if (handleLink) {
      const href = handleLink.getAttribute("href") || "";
      const match = href.match(/^\/(@[^/?#]+)/);
      if (match) channelHandle = match[1];
    }
    if (!channelHandle && channelText.startsWith("@")) {
      channelHandle = channelText.split(/\s+/)[0];
    }

    const titleEl = card.querySelector(
      "#video-title, .yt-lockup-metadata-view-model__heading-reset, h3 a, a#video-title-link"
    );
    const titleText = titleEl ? (titleEl.textContent || "").trim() : "";

    const channelId = extractChannelIdFromCard(card);
    return { vid, channelText, channelHandle, channelId, titleText };
  }

  function extractWatchMeta() {
    const vid = normalizeVideoId();
    const channelEl = document.querySelector("ytd-watch-metadata ytd-channel-name, #owner #channel-name");
    const handleEl = document.querySelector("ytd-watch-metadata a[href^='/@'], #owner a[href^='/@']");
    const channelText = channelEl ? (channelEl.textContent || "").trim() : "";
    const handleHref = handleEl ? (handleEl.getAttribute("href") || "") : "";
    const handleMatch = handleHref.match(/^\/(@[^/?#]+)/);
    const channelHandle = handleMatch
      ? handleMatch[1]
      : (channelText.startsWith("@") ? channelText.split(/\s+/)[0] : "");
    const titleEl = document.querySelector("ytd-watch-metadata h1, h1.ytd-watch-metadata");
    const titleText = titleEl ? (titleEl.textContent || "").trim() : "";
    let channelId = document.querySelector("meta[itemprop='channelId']")?.getAttribute("content") || "";
    if (!channelId) {
      const cidLink = document.querySelector("ytd-watch-metadata a[href*='/channel/UC'], #owner a[href*='/channel/UC']");
      const m = (cidLink?.getAttribute("href") || "").match(/\/channel\/(UC[a-zA-Z0-9_-]{22})/);
      if (m) channelId = m[1];
    }
    return { vid, channelText, channelHandle, channelId, titleText };
  }

  function isAllowlisted(videoId, channelText, channelHandle, cfg, channelId = "") {
    const vids = new Set((cfg.allowedVideoIds || []).map((v) => String(v).toLowerCase()));
    if (videoId && vids.has(String(videoId).toLowerCase())) return true;

    const candidates = [channelText, channelHandle, channelId].map((s) => String(s || "").toLowerCase()).filter(Boolean);
    const allowedChans = (cfg.allowedChannels || []).map((c) => String(c).toLowerCase()).filter(Boolean);
    return allowedChans.some((c) => candidates.some((cand) => cand.includes(c)));
  }

  function isBlockedVideoId(videoId, cfg) {
    if (!videoId) return false;
    const ids = new Set((cfg.blockedVideoIds || []).map((v) => String(v).toLowerCase()));
    if (!ids.size) return false;
    return ids.has(String(videoId).toLowerCase());
  }

  function matchesBlockedChannel(channelText, channelHandle, cfg, channelId = "") {
    if (cfg.useAiSList && channelId && aislistSet.has(channelId)) return true;
    const candidates = [channelText, channelHandle, channelId].map((s) => String(s || "").toLowerCase()).filter(Boolean);
    if (!candidates.length) return false;
    const blocked = (cfg.blockedChannels || []).map((c) => String(c).toLowerCase()).filter(Boolean);
    return blocked.some((c) => candidates.some((cand) => cand.includes(c)));
  }

  function matchesKeywords(titleText, descText, cfg) {
    const rules = cfg.keywordRules || [];
    if (!rules.length) return false;
    const haystack = cfg.searchDescriptionForKeywords
      ? `${titleText || ""} \n ${descText || ""}`
      : `${titleText || ""}`;
    const lower = haystack.toLowerCase();

    for (const rule of rules) {
      if (!rule) continue;
      if (typeof rule === "string") {
        if (lower.includes(rule.toLowerCase())) return true;
      } else if (rule.pattern) {
        try {
          const re = new RegExp(rule.pattern, rule.flags || "i");
          if (re.test(haystack)) return true;
        } catch (_) {
          if (lower.includes(String(rule.pattern).toLowerCase())) return true;
        }
      }
    }
    return false;
  }

  function hasNativeDisclosure(rootEl) {
    if (!rootEl || !rootEl.querySelectorAll) return false;
    const targets = rootEl.querySelectorAll(
      [
        "ytd-info-panel-content-renderer",
        "ytd-info-panel-container-renderer",
        "yt-info-panel-content-view-model",
        ".badge",
        "ytd-badge-supported-renderer",
        "badge-shape",
        "#structured-description ytd-horizontal-card-list-renderer",
        "#description-inline-expander [aria-label*='synthetic' i]",
        "#description-inline-expander [aria-label*='altered' i]"
      ].join(", ")
    );
    const scopeText = targets.length
      ? Array.from(targets).map((el) => el.innerText || el.textContent || "").join(" ").toLowerCase()
      : "";
    return NATIVE_PHRASES.some((phrase) => scopeText.includes(phrase));
  }

  function hasSoftHeuristic(titleText) {
    const t = titleText || "";
    const capsLetters = (t.match(/[A-Z]/g) || []).length;
    const letters = (t.match(/[A-Za-z]/g) || []).length;
    const highCaps = letters >= 12 && capsLetters / letters > 0.65;
    const aiTropes = /\b(insane|mind[- ]?blowing|you won't believe|hyper[- ]?realistic|8k ai|ai story|robot voice)\b/i.test(t);
    return highCaps && aiTropes;
  }

  async function addBlockedChannel(channelValue, fallbackCfg) {
    const clean = String(channelValue || "").trim();
    if (!clean) return;
    const latest = getLatestAiConfig(fallbackCfg);
    const next = Array.from(new Set([...(latest.blockedChannels || []), clean]));
    const allowed = (latest.allowedChannels || []).filter((c) => String(c).toLowerCase() !== clean.toLowerCase());
    await browser.storage.local.set({ aiBlocker: { ...latest, blockedChannels: next, allowedChannels: allowed } });
  }

  async function addAllowedChannel(channelValue, fallbackCfg) {
    const clean = String(channelValue || "").trim();
    if (!clean) return;
    const latest = getLatestAiConfig(fallbackCfg);
    const next = Array.from(new Set([...(latest.allowedChannels || []), clean]));
    const blocked = (latest.blockedChannels || []).filter((c) => String(c).toLowerCase() !== clean.toLowerCase());
    await browser.storage.local.set({ aiBlocker: { ...latest, allowedChannels: next, blockedChannels: blocked } });
  }

  async function addBlockedVideo(videoId, fallbackCfg) {
    const clean = String(videoId || "").trim();
    if (!clean) return;
    const latest = getLatestAiConfig(fallbackCfg);
    const next = Array.from(new Set([...(latest.blockedVideoIds || []), clean]));
    const allowed = (latest.allowedVideoIds || []).filter((v) => String(v).toLowerCase() !== clean.toLowerCase());
    await browser.storage.local.set({ aiBlocker: { ...latest, blockedVideoIds: next, allowedVideoIds: allowed } });
  }

  function hideCard(cardEl) {
    if (!cardEl) return;
    setCardHidden(cardEl.closest("ytd-rich-item-renderer") || cardEl, true);
  }

  function buildMenuActions(meta, cardEl, fallbackCfg) {
    const actions = [];
    const targetChannel = String(meta.channelHandle || meta.channelText || "").trim();

    if (meta.vid) {
      actions.push({
        kind: "block",
        label: "Block AI Video (TubeBear)",
        run: async () => {
          await addBlockedVideo(meta.vid, fallbackCfg);
          hideCard(cardEl);
        }
      });
    }

    if (targetChannel) {
      actions.push({
        kind: "block",
        label: `Block AI Channel (${targetChannel})`,
        run: async () => {
          await addBlockedChannel(targetChannel, fallbackCfg);
          hideCard(cardEl);
        }
      });
    }

    if (!actions.length && meta.titleText) {
      actions.push({
        kind: "block",
        label: "Block This Title (TubeBear)",
        run: async () => {
          const latest = getLatestAiConfig(fallbackCfg);
          const nextKw = Array.from(new Set([...(latest.keywordRules || []), meta.titleText].filter(Boolean)));
          await browser.storage.local.set({ aiBlocker: { ...latest, keywordRules: nextKw } });
          hideCard(cardEl);
        }
      });
    }

    actions.push({
      kind: "settings",
      label: "TubeBear Settings",
      run: async () => {
        browser.runtime.sendMessage({ type: "OPEN_OPTIONS" }).catch(() => {});
      }
    });
    actions.push({ kind: "cancel", label: "Cancel", run: async () => {} });
    return actions;
  }

  function openContextMenu(ev, meta, cardEl, fallbackCfg) {
    ev.preventDefault();
    ev.stopPropagation();
    ev.stopImmediatePropagation();
    removeContextMenu();

    const actions = buildMenuActions(meta, cardEl, fallbackCfg);

    const menu = document.createElement("div");
    menu.id = "tubebear-card-context-menu";
    menu.style.cssText =
      "position:fixed;z-index:2147483647;background:#1d2025;color:#eef1f5;border:1px solid #454d59;border-radius:8px;padding:6px;box-shadow:0 10px 28px rgba(0,0,0,0.65);font-family:system-ui,sans-serif;font-size:14px;min-width:230px;max-width:340px;";

    const left = Math.min(ev.clientX || 0, window.innerWidth - 255);
    const top = Math.min(ev.clientY || 0, window.innerHeight - 205);
    menu.style.left = `${Math.max(8, left)}px`;
    menu.style.top = `${Math.max(8, top)}px`;

    actions.forEach((action, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = action.label;
      btn.style.cssText = ITEM_STYLES[action.kind] || CANCEL_ITEM_STYLE;
      if (index > 0) btn.style.marginTop = "6px";
      btn.addEventListener("click", async (clickEv) => {
        clickEv.stopPropagation();
        try {
          await action.run();
        } catch (_) {}
        removeContextMenu();
      });
      menu.appendChild(btn);
    });

    document.body.appendChild(menu);
    activeMenu = menu;
  }

  function visibleMenuPopups() {
    return Array.from(document.querySelectorAll("ytd-menu-popup-renderer")).filter((menu) => {
      const rect = menu.getBoundingClientRect();
      return rect.height > 20 && rect.width > 20;
    });
  }

  function targetKey(meta) {
    return `${meta.vid || ""}|${meta.channelHandle || meta.channelText || ""}`;
  }

  function openMenuButton() {
    return document.querySelector(
      "ytd-menu-renderer button[aria-expanded='true'], button[aria-expanded='true'][aria-haspopup='true'], button[aria-expanded='true'][aria-haspopup='menu']"
    );
  }

  // A popup belongs to the card that holds it. YouTube can move popups into a
  // page-level container, so fall back to the menu button that is open now.
  function menuTargetFor(popup) {
    const card = findCardFromNode(popup) || findCardFromNode(openMenuButton());
    if (card) {
      const meta = extractCardMeta(card);
      if (meta.vid || meta.channelText || meta.channelHandle || meta.titleText) {
        return { meta, card };
      }
    }
    if (window.location.pathname === "/watch") {
      const meta = extractWatchMeta();
      if (meta.vid || meta.channelText || meta.channelHandle) {
        return { meta, card: null };
      }
    }
    return null;
  }

  function makeNativeMenuItem(action, popup, key) {
    const item = document.createElement("div");
    item.setAttribute(MENU_ITEM_ATTR, "1");
    item.setAttribute("role", "menuitem");
    item.textContent = action.label;
    item.style.cssText = [
      "display:flex",
      "align-items:center",
      "min-height:36px",
      "padding:0 16px",
      "box-sizing:border-box",
      "font-family:Roboto,system-ui,sans-serif",
      "font-size:14px",
      "color:var(--yt-spec-text-primary,#f1f1f1)",
      "cursor:pointer",
      "user-select:none"
    ].join(";");

    item.addEventListener("mouseenter", () => {
      item.style.background = "var(--yt-spec-badge-chip-background,rgba(255,255,255,0.1))";
    });
    item.addEventListener("mouseleave", () => {
      item.style.background = "transparent";
    });
    item.addEventListener("mousedown", (ev) => {
      ev.stopPropagation();
    }, true);
    item.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();

      // Act only while the menu still shows the card this item was made for.
      // Check before closing, because closing can clear the open-menu marker.
      const current = menuTargetFor(popup);
      const matches = Boolean(current) && targetKey(current.meta) === key;

      // Escape closes the menu, as a user would. A made-up click on the page
      // would also close the player's own settings menu.
      visibleMenuPopups().forEach(pressEscapeOn);
      if (!matches) return;
      try {
        await action.run();
      } catch (_) {}
    });
    return item;
  }

  function pressEscapeOn(el) {
    const opts = { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true, composed: true };
    try {
      el.dispatchEvent(new KeyboardEvent("keydown", opts));
    } catch (_) {}
  }

  function injectNativeMenuItems(cfg) {
    if (!cfg || !cfg.enabled) return;
    if (isPlayingPage()) return;

    visibleMenuPopups().forEach((popup) => {
      const target = menuTargetFor(popup);
      if (!target) return;

      const key = targetKey(target.meta);
      if (popup.getAttribute("data-tubebear-menu-for") !== key) {
        popup.querySelectorAll(`[${MENU_ITEM_ATTR}]`).forEach((el) => el.remove());
        popup.setAttribute("data-tubebear-menu-for", key);
      } else if (popup.querySelector(`[${MENU_ITEM_ATTR}]`)) {
        return;
      }

      const actions = buildMenuActions(target.meta, target.card, cfg).filter((action) => action.kind === "block");
      if (!actions.length) return;

      const host = popup.querySelector("#items, tp-yt-paper-listbox, #main") || popup;
      actions
        .map((action) => makeNativeMenuItem(action, popup, key))
        .reverse()
        .forEach((item) => host.prepend(item));
    });
  }

  function setCardHidden(cardEl, hidden) {
    if (hidden) {
      if (cardEl.dataset.tubebearAiHidden !== "1") cardEl.dataset.tubebearAiHidden = "1";
      if (cardEl.style.display !== "none") cardEl.style.display = "none";
      return;
    }
    if (cardEl.dataset.tubebearAiHidden) delete cardEl.dataset.tubebearAiHidden;
    if (!cardEl.dataset.tubebearFeedHidden && cardEl.style.display === "none") {
      cardEl.style.display = "";
    }
  }

  function clearHiddenCards() {
    document.querySelectorAll("[data-tubebear-ai-hidden]").forEach((cardEl) => {
      setCardHidden(cardEl, false);
    });
  }

  function processCards(cfg) {
    const cards = document.querySelectorAll(CARD_SELECTOR);
    cards.forEach((card) => {
      const { vid, channelText, channelHandle, channelId, titleText } = extractCardMeta(card);
      if (!vid && !titleText && !channelText) return;

      const outerCard = card.closest("ytd-rich-item-renderer") || card;

      if (isAllowlisted(vid, channelText, channelHandle, cfg, channelId)) {
        setCardHidden(outerCard, false);
        if (outerCard.style.opacity) outerCard.style.opacity = "";
        delete outerCard.dataset.leanytAiFlagged;
        return;
      }

      const nativeHit = cfg.blockNativeDisclosure && hasNativeDisclosure(card);
      const chanHit = matchesBlockedChannel(channelText, channelHandle, cfg, channelId);
      const kwHit = matchesKeywords(titleText, "", cfg);
      const vidHit = isBlockedVideoId(vid, cfg);

      if (nativeHit || chanHit || kwHit || vidHit) {
        setCardHidden(outerCard, true);
        return;
      }

      setCardHidden(outerCard, false);

      if (cfg.enableHeuristicBadge && hasSoftHeuristic(titleText)) {
        if (outerCard.style.opacity !== "0.55") outerCard.style.opacity = "0.55";
        outerCard.dataset.leanytAiFlagged = "1";
      } else if (outerCard.dataset.leanytAiFlagged) {
        outerCard.style.opacity = "";
        delete outerCard.dataset.leanytAiFlagged;
      }
    });
  }

  function findUnderPlayerHost() {
    return (
      document.querySelector("#below") ||
      document.querySelector("ytd-watch-metadata") ||
      document.querySelector("#player-container-outer")?.parentElement ||
      document.querySelector("#primary-inner") ||
      document.body
    );
  }

  function ensureWatchChannelButtons(cfg, channelText, channelHandle) {
    const targetChannel = (channelHandle || channelText || "").trim();
    const blockBtn = document.getElementById("tubebear-watch-block-channel-btn");
    const safeBtn = document.getElementById("tubebear-watch-safe-channel-btn");
    if (!targetChannel) {
      if (blockBtn) blockBtn.remove();
      if (safeBtn) safeBtn.remove();
      return;
    }

    const ownerHost =
      document.querySelector("ytd-watch-metadata #owner") ||
      document.querySelector("#top-row #owner") ||
      document.querySelector("ytd-watch-metadata #top-row");
    if (!ownerHost) return;

    const isSafe = isAllowlisted("", channelText, channelHandle, cfg);

    // A channel marked AI safe keeps no block button.
    if (isSafe) {
      if (blockBtn) blockBtn.remove();
    } else if (blockBtn) {
      // Write only on a real change. A repeat text write is a DOM change, and
      // the page observer turns that into another pass.
      if (blockBtn.dataset.channelTarget !== targetChannel) {
        blockBtn.dataset.channelTarget = targetChannel;
        if (!blockBtn.disabled) blockBtn.textContent = `Block AI (${targetChannel})`;
      }
    } else {
      const btn = document.createElement("button");
      btn.id = "tubebear-watch-block-channel-btn";
      btn.type = "button";
      btn.dataset.channelTarget = targetChannel;
      btn.textContent = `Block AI (${targetChannel})`;
      btn.title = "Add this channel to TubeBear AI blocked channels";
      btn.style.cssText =
        "margin-left:10px;padding:6px 12px;border-radius:18px;border:1px solid #7d2c2c;background:#2b1919;color:#ffd6d6;font-family:system-ui,sans-serif;font-size:13px;font-weight:600;cursor:pointer;";

      btn.addEventListener("click", async () => {
        const target = btn.dataset.channelTarget;
        if (!target) return;
        try {
          await addBlockedChannel(target, cfg);
        } catch (err) {
          // A rejected save must not look like a dead button.
          btn.textContent = "Block failed, not saved";
          btn.title = `TubeBear could not save the setting: ${(err && err.message) || err}`;
          return;
        }
        btn.textContent = `Blocked (${target})`;
        btn.disabled = true;
        btn.style.opacity = "0.65";
      });

      ownerHost.appendChild(btn);
    }

    if (safeBtn) {
      if (safeBtn.dataset.channelTarget !== targetChannel) {
        safeBtn.dataset.channelTarget = targetChannel;
        safeBtn.textContent = isSafe ? "AI Safe" : "Mark AI Safe";
      }
      if (safeBtn.disabled !== isSafe) {
        safeBtn.disabled = isSafe;
        safeBtn.style.opacity = isSafe ? "0.65" : "1";
      }
      return;
    }

    const btn = document.createElement("button");
    btn.id = "tubebear-watch-safe-channel-btn";
    btn.type = "button";
    btn.dataset.channelTarget = targetChannel;
    btn.textContent = isSafe ? "AI Safe" : "Mark AI Safe";
    btn.title = "Mark this channel AI safe and stop blocking it";
    btn.style.cssText =
      "margin-left:8px;padding:6px 12px;border-radius:18px;border:1px solid #2f5d3a;background:#16261b;color:#c8f0d0;font-family:system-ui,sans-serif;font-size:13px;font-weight:600;cursor:pointer;";
    if (isSafe) {
      btn.disabled = true;
      btn.style.opacity = "0.65";
    }

    btn.addEventListener("click", async () => {
      const target = btn.dataset.channelTarget;
      if (!target) return;
      try {
        await addAllowedChannel(target, cfg);
      } catch (err) {
        btn.textContent = "Save failed";
        btn.title = `TubeBear could not save the setting: ${(err && err.message) || err}`;
        return;
      }
      const blockNow = document.getElementById("tubebear-watch-block-channel-btn");
      if (blockNow) blockNow.remove();
      btn.textContent = "AI Safe";
      btn.disabled = true;
      btn.style.opacity = "0.65";
    });

    ownerHost.appendChild(btn);
  }

  function renderDirectGuard(cfg, vid, channelText, channelHandle, titleText, descText) {
    const existing = document.getElementById("leanyt-ai-guard-banner");
    const watchMetaScope = document.querySelector("#below, #meta, ytd-watch-metadata");
    const nativeHit = cfg.blockNativeDisclosure && hasNativeDisclosure(watchMetaScope);
    const chanHit = matchesBlockedChannel(channelText, channelHandle, cfg);
    const kwHit = matchesKeywords(titleText, descText, cfg);
    const vidHit = isBlockedVideoId(vid, cfg);

    if (isAllowlisted(vid, channelText, channelHandle, cfg) || !(nativeHit || chanHit || kwHit || vidHit)) {
      if (existing) existing.remove();
      return;
    }

    const video = document.querySelector("video");
    const guardKey = `${vid || ""}`;
    if (
      video &&
      video.dataset.leanytGuardBypassedForVid !== guardKey &&
      video.dataset.leanytGuardTrippedForVid !== guardKey
    ) {
      video.dataset.leanytGuardTrippedForVid = guardKey;
      video.pause();
      video.muted = true;
    }

    const host = findUnderPlayerHost();
    if (existing) {
      if (existing.parentElement !== host) {
        host.prepend(existing);
      }
      return;
    }

    const banner = document.createElement("div");
    banner.id = "leanyt-ai-guard-banner";
    banner.style.cssText =
      "margin:10px 0;padding:10px 14px;border-radius:8px;background:#241818;color:#f5e6e6;border:1px solid #a33;font-family:Roboto,Arial,sans-serif;font-size:16px;line-height:1.35;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;z-index:9999;";

    const msg = document.createElement("span");
    msg.textContent = "TubeBear flagged this video under your AI filter rules.";

    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;gap:10px;flex-wrap:wrap;";

    const homeBtn = document.createElement("button");
    homeBtn.type = "button";
    homeBtn.textContent = "Back to Home";
    homeBtn.style.cssText = "padding:7px 13px;font-family:inherit;font-size:15px;cursor:pointer;";
    homeBtn.onclick = () => {
      window.location.href = "https://www.youtube.com/";
    };

    const watchBtn = document.createElement("button");
    watchBtn.type = "button";
    watchBtn.textContent = "Watch Anyway";
    watchBtn.style.cssText = "padding:7px 13px;font-family:inherit;font-size:15px;cursor:pointer;";
    watchBtn.onclick = async () => {
      if (video) {
        video.dataset.leanytGuardBypassedForVid = guardKey;
        video.muted = false;
        video.play().catch(() => {});
      }
      if (vid) {
        const latest = getLatestAiConfig(cfg);
        const next = Array.from(new Set([...(latest.allowedVideoIds || []), vid]));
        await browser.storage.local.set({ aiBlocker: { ...latest, allowedVideoIds: next } });
      }
      banner.remove();
    };

    const allowChanBtn = document.createElement("button");
    allowChanBtn.type = "button";
    allowChanBtn.textContent = "Allow Channel";
    allowChanBtn.style.cssText = "padding:7px 13px;font-family:inherit;font-size:15px;cursor:pointer;";
    allowChanBtn.onclick = async () => {
      if (video) {
        video.dataset.leanytGuardBypassedForVid = guardKey;
        video.muted = false;
        video.play().catch(() => {});
      }
      const chanId = channelHandle || channelText;
      if (chanId) {
        const latest = getLatestAiConfig(cfg);
        const next = Array.from(new Set([...(latest.allowedChannels || []), chanId.trim()]));
        await browser.storage.local.set({ aiBlocker: { ...latest, allowedChannels: next } });
      }
      banner.remove();
    };

    actions.appendChild(homeBtn);
    actions.appendChild(watchBtn);
    actions.appendChild(allowChanBtn);
    banner.appendChild(msg);
    banner.appendChild(actions);
    host.prepend(banner);
  }

  function observeWatchDescription(cfg) {
    const descContainer = document.querySelector("ytd-watch-metadata #description");
    if (!descContainer || descContainer.dataset.tubebearDescObserved === "1") return;
    descContainer.dataset.tubebearDescObserved = "1";

    const obs = new MutationObserver(() => {
      const latest = getLatestAiConfig(cfg);
      if (latest && latest.enabled && window.location.pathname === "/watch") {
        sync(latest);
      }
    });
    obs.observe(descContainer, { childList: true, subtree: true, characterData: true });
  }

  if (!window.__tubebearCtxGlobalBound) {
    window.__tubebearCtxGlobalBound = "1";

    document.addEventListener(
      "contextmenu",
      (ev) => {
        if (ev.shiftKey) return;
        const aiCfg = getLatestAiConfig({});
        if (!aiCfg || !aiCfg.enabled) return;
        if (isPlayingPage()) return;

        const targetNode = ev.target instanceof Element ? ev.target : ev.target?.parentElement;
        if (!targetNode) return;
        if (inMainPlayer(targetNode)) return;

        // Cards only. On the player the right click stays YouTube's own.
        // A hover preview hides the card element, so fall back to the stack
        // under the pointer before giving up.
        const card = findCardFromNode(targetNode) || findCardAtPoint(ev);
        if (!card) return;
        const meta = extractCardMeta(card);
        if (meta.vid || meta.channelText || meta.channelHandle || meta.titleText) {
          openContextMenu(ev, meta, card, aiCfg);
        }
      },
      true
    );

    // YouTube can reuse a menu popup, so check again after a click opens one.
    document.addEventListener(
      "click",
      () => {
        setTimeout(() => injectNativeMenuItems(getLatestAiConfig({})), 120);
      },
      true
    );

    document.addEventListener("click", (ev) => {
      if (activeMenu && !activeMenu.contains(ev.target)) {
        removeContextMenu();
      }
    });

    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        removeContextMenu();
      }
    });
  }

  function sync(cfg) {
    if (!cfg || !cfg.enabled) {
      removeContextMenu();
      clearHiddenCards();
      return;
    }
    if (cfg.useAiSList && !aislistInitDone) {
      aislistInitDone = true;
      loadAiSListCache().then(() => processCards(cfg));
      browser.runtime.sendMessage({ type: "SYNC_AISLIST" }).catch(() => {});
    }
    processCards(cfg);
    injectNativeMenuItems(cfg);

    if (window.location.pathname === "/watch") {
      observeWatchDescription(cfg);
      const { vid, channelText, channelHandle, titleText } = extractWatchMeta();
      const descEl = document.querySelector(
        "ytd-watch-metadata #description-inline-expander, ytd-watch-metadata #description"
      );

      ensureWatchChannelButtons(cfg, channelText, channelHandle);
      renderDirectGuard(
        cfg,
        vid,
        channelText,
        channelHandle,
        titleText,
        descEl ? (descEl.innerText || descEl.textContent || "") : ""
      );
    } else {
      const existing = document.getElementById("leanyt-ai-guard-banner");
      if (existing) existing.remove();
      const watchBtn = document.getElementById("tubebear-watch-block-channel-btn");
      if (watchBtn) watchBtn.remove();
    }
  }

  return { sync };
})();

// TubeBear background worker: opens options.html when requested by content script
// Chrome exposes only chrome.*; Firefox has both names.
if (typeof browser === "undefined") globalThis.browser = globalThis.chrome;

browser.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === "OPEN_OPTIONS") {
    return browser.runtime.openOptionsPage();
  }
  return undefined;
});

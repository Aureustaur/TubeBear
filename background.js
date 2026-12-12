// TubeBear background worker: opens options.html when requested by content script
browser.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === "OPEN_OPTIONS") {
    return browser.runtime.openOptionsPage();
  }
  return undefined;
});

// Builds a Chromium-loadable copy of TubeBear in dist/chrome.
// Chromium needs a service worker background, PNG icons, and no gecko settings.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "dist", "chrome");

const EXTENSION_FILES = ["background.js", "content.js", "options.js", "options.html"];
const EXTENSION_DIRS = ["modules", "icons"];

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dest);
    else fs.copyFileSync(src, dest);
  }
}

function chromeManifest(source) {
  const m = JSON.parse(JSON.stringify(source));
  delete m.browser_specific_settings;

  m.background = { service_worker: "background.js" };
  m.icons = { 16: "icons/tubebear-16.png", 32: "icons/tubebear-32.png", 48: "icons/tubebear-48.png", 128: "icons/tubebear-128.png" };
  if (m.action) {
    m.action.default_icon = { 16: "icons/tubebear-16.png", 32: "icons/tubebear-32.png", 48: "icons/tubebear-48.png", 128: "icons/tubebear-128.png" };
  }
  return m;
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

for (const file of EXTENSION_FILES) fs.copyFileSync(path.join(ROOT, file), path.join(OUT, file));
for (const dir of EXTENSION_DIRS) copyDir(path.join(ROOT, dir), path.join(OUT, dir));

const source = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
fs.writeFileSync(path.join(OUT, "manifest.json"), `${JSON.stringify(chromeManifest(source), null, 2)}\n`);

console.log(`Chromium build ready: ${OUT}`);

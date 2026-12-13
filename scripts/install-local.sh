#!/usr/bin/env bash
# Build TubeBear from this folder and install it permanently in Firefox.
#
# This copies an unsigned build into a profile that allows one: Firefox ESR,
# Developer Edition or Nightly with xpinstall.signatures.required set to
# false. Release Firefox refuses unsigned add-ons, so it is not a target.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
ID="tubebear@morninglion.local"
PROFILE_ROOT="${FIREFOX_PROFILE_ROOT:-$HOME/.mozilla/firefox}"
PROFILES_INI="$PROFILE_ROOT/profiles.ini"
ENV_FILE="${TUBEBEAR_ENV:-$HOME/.config/tubebear/amo.env}"

# The env file only carries FIREFOX_PROFILE, so the right profile is used
# without typing the path each time. A value in the shell wins over the file.
FILE_PROFILE=""
if [ -f "$ENV_FILE" ]; then
  FILE_PROFILE=$(sed -n 's/^[[:space:]]*FIREFOX_PROFILE[[:space:]]*=[[:space:]]*//p' "$ENV_FILE" | tail -1)
  FILE_PROFILE=${FILE_PROFILE%\"}
  FILE_PROFILE=${FILE_PROFILE#\"}
fi

# List every usable profile, best first: the ones that allow an unsigned
# add-on, then the default of the current install, then a profile marked
# Default=1, then the rest of profiles.ini, then any profile folder that
# profiles.ini does not list (a copied ESR profile is one of those).
find_profiles() {
  python3 - "$PROFILES_INI" "$PROFILE_ROOT" <<'PY'
import configparser
import os
import sys

ini, root = sys.argv[1], sys.argv[2]

def usable(path):
    return os.path.isdir(path) and os.path.isfile(os.path.join(path, "prefs.js"))

def allows_unsigned(path):
    for name in ("user.js", "prefs.js"):
        target = os.path.join(path, name)
        if not os.path.isfile(target):
            continue
        try:
            text = open(target, encoding="utf-8", errors="replace").read()
        except OSError:
            continue
        for line in text.splitlines():
            if "xpinstall.signatures.required" in line and "false" in line:
                return True
    return False

profiles = []
install_default = ""
if os.path.isfile(ini):
    parser = configparser.RawConfigParser()
    try:
        parser.read(ini)
    except configparser.Error:
        parser = None
    if parser is not None:
        for section in parser.sections():
            if section.startswith("Install"):
                install_default = (parser.get(section, "Default", fallback="") or "").strip()
            elif section.startswith("Profile"):
                path = (parser.get(section, "Path", fallback="") or "").strip()
                if not path:
                    continue
                relative = (parser.get(section, "IsRelative", fallback="1") or "1").strip() != "0"
                is_default = (parser.get(section, "Default", fallback="0") or "0").strip() == "1"
                full = os.path.normpath(os.path.join(root, path) if relative else path)
                profiles.append({"key": path, "full": full, "default": is_default})

preferred = []
if install_default:
    wanted = os.path.normpath(os.path.join(root, install_default))
    preferred += [p["full"] for p in profiles if p["key"] == install_default or p["full"] == wanted]
preferred += [p["full"] for p in profiles if p["default"]]
preferred += [p["full"] for p in profiles]

seen = set()
final = []
for path in preferred + (sorted(
        os.path.join(root, name) for name in os.listdir(root) if os.path.isdir(os.path.join(root, name)))
        if os.path.isdir(root) else []):
    if path in seen or not usable(path):
        continue
    seen.add(path)
    final.append(path)

final.sort(key=lambda p: 0 if allows_unsigned(p) else 1)
for path in final:
    print(path)
PY
}

# ESR, Developer Edition and Nightly accept an unsigned build once the
# preference is off. Release Firefox never does.
profile_allows_unsigned() {
  grep -qs 'xpinstall.signatures.required"[[:space:]]*,[[:space:]]*false' \
    "$1/user.js" "$1/prefs.js" 2>/dev/null
}

allows_unsigned() {
  profile_allows_unsigned "$PROFILE"
}

PROFILE="${FIREFOX_PROFILE:-$FILE_PROFILE}"
if [ -z "$PROFILE" ]; then
  # A plain run takes the first profile that can keep an unsigned build, so
  # the copied ESR profile wins over the release one.
  CANDIDATES=()
  while IFS= read -r candidate; do
    [ -n "$candidate" ] && CANDIDATES+=("$candidate")
  done < <(find_profiles)
  for candidate in "${CANDIDATES[@]:-}"; do
    if [ -n "$candidate" ] && profile_allows_unsigned "$candidate"; then
      PROFILE="$candidate"
      break
    fi
  done
  if [ -z "${PROFILE:-}" ] && [ "${#CANDIDATES[@]}" -gt 0 ]; then
    PROFILE="${CANDIDATES[0]}"
  fi
fi

if [ -z "${PROFILE:-}" ] || [ ! -d "$PROFILE" ]; then
  cat >&2 <<EOF
No Firefox profile found, so there is nothing to install into.
Looked for: $PROFILES_INI

Name the profile folder yourself and run again:
  FIREFOX_PROFILE=$HOME/.mozilla/firefox/<profile-folder> $0
EOF
  exit 1
fi

if ! allows_unsigned; then
  cat >&2 <<EOF
This profile does not allow an unsigned add-on, so the build cannot stay in it:
  $PROFILE

Use a profile from Firefox ESR, Developer Edition or Nightly, and set
xpinstall.signatures.required to false in that profile's user.js.
Then run this script again.
EOF
  exit 1
fi

if ! command -v web-ext >/dev/null 2>&1; then
  echo "web-ext is not installed. Run: npm install --global web-ext" >&2
  exit 1
fi

STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT
cp -r "$ROOT"/. "$STAGE"/
rm -rf "$STAGE/.git" "$STAGE/.github" "$STAGE/.freebuff" "$STAGE/.cloud-attachments" \
  "$STAGE/dist" "$STAGE/scripts" "$STAGE/web-ext-artifacts"
rm -f "$STAGE/README.md" "$STAGE/LICENSE" "$STAGE/.gitignore"

# Every build gets its own version, so Firefox sees an update instead of the
# same version again. AMO allows 1 to 4 numbers, each with at most 9 digits.
# The source manifest is not touched.
VER=$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["version"])' "$STAGE/manifest.json")
BUILD_VER="$VER.$(($(date +%s) % 1000000000))"
python3 - "$STAGE/manifest.json" "$BUILD_VER" <<'PY'
import json, sys
path, version = sys.argv[1], sys.argv[2]
data = json.load(open(path))
data["version"] = version
json.dump(data, open(path, "w"), indent=2)
open(path, "a").write("\n")
PY

echo "Building TubeBear $BUILD_VER for $PROFILE ..."
(cd "$STAGE" && web-ext build --overwrite-dest --artifacts-dir "$STAGE/out" >/dev/null)

XPI=$(find "$STAGE/out" -name '*.zip' | head -1)
if [ -z "$XPI" ]; then
  echo "The build gave no package back." >&2
  exit 1
fi

mkdir -p "$PROFILE/extensions"
install -m 644 "$XPI" "$PROFILE/extensions/$ID.xpi"

# Firefox keeps a sideloaded add-on off unless the scope allows it.
if ! grep -qs 'extensions.autoDisableScopes' "$PROFILE/user.js"; then
  echo 'user_pref("extensions.autoDisableScopes", 0);' >> "$PROFILE/user.js"
fi

echo "Installed TubeBear $BUILD_VER in:"
echo "  $PROFILE/extensions/$ID.xpi"
echo "Quit Firefox and start it again. Then check about:addons."

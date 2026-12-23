#!/bin/bash
# Builds "dist/Chess Trainer.app" from this folder and the shared interface in ../prototype.
#   ./build.sh            build the app
#   ./build.sh --install  build, then copy it to ~/Applications
set -euo pipefail
cd "$(dirname "$0")"

APP="${CT_OUT:-dist}/Chess Trainer.app"   # CT_OUT=release ./build.sh builds a copy elsewhere
WEB_SRC="../prototype"

echo "Compiling…"
swift build -c release
BIN="$(swift build -c release --show-bin-path)/ChessTrainer"

echo "Assembling $APP"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources/web/vendor"
cp "$BIN" "$APP/Contents/MacOS/ChessTrainer"
cp Info.plist "$APP/Contents/Info.plist"

# The interface: same files as the web prototype, with chess.js bundled so it works offline
cp "$WEB_SRC/index.html" "$WEB_SRC/app.js" "$WEB_SRC/engine.js" "$WEB_SRC/openings.js" "$WEB_SRC/puzzles.js" "$APP/Contents/Resources/web/"
cp -R "$WEB_SRC/pieces" "$APP/Contents/Resources/web/pieces"
cp vendor/chess.js "$APP/Contents/Resources/web/vendor/chess.js"
sed -i '' 's#https://cdnjs.cloudflare.com/ajax/libs/chess.js/0.10.3/chess.min.js#vendor/chess.js#' "$APP/Contents/Resources/web/index.html"

# Icon
if [ ! -f AppIcon.icns ]; then
  swift make_icon.swift build/AppIcon.iconset >/dev/null
  iconutil -c icns build/AppIcon.iconset -o AppIcon.icns
fi
cp AppIcon.icns "$APP/Contents/Resources/AppIcon.icns"

# Native engine: bundle Homebrew's Stockfish if it is installed (the app also finds it at runtime)
if SF="$(command -v stockfish)"; then
  cp "$(realpath "$SF")" "$APP/Contents/Resources/stockfish"
  echo "Bundled Stockfish from $SF"
else
  echo "Stockfish not installed: the app will use the web engine. For the native one: brew install stockfish"
fi

codesign --force --deep --sign - "$APP" >/dev/null 2>&1 || echo "(ad-hoc signing skipped)"
echo "Built $APP"

if [ "${1:-}" = "--install" ]; then
  mkdir -p "$HOME/Applications"
  rm -rf "$HOME/Applications/Chess Trainer.app"
  cp -R "$APP" "$HOME/Applications/"
  echo "Installed to ~/Applications/Chess Trainer.app"
fi

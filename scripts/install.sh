#!/usr/bin/env bash
# Preview installer: build from this checkout and put `bigcode` on PATH.
# Does not ship a signed macOS .dmg.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PREFIX="${PREFIX:-$HOME/.local}"
BIN_DIR="$PREFIX/bin"

if ! command -v node >/dev/null 2>&1; then
  echo "Need Node.js 22+ on PATH." >&2
  exit 1
fi

cd "$ROOT"
npm install
npm run build

mkdir -p "$BIN_DIR"
cat > "$BIN_DIR/bigcode" <<EOF
#!/usr/bin/env bash
exec node "$ROOT/dist/server/index.js" "\$@"
EOF
chmod +x "$BIN_DIR/bigcode"

echo "Installed $BIN_DIR/bigcode"
echo "Add $BIN_DIR to PATH if needed, then run: bigcode"
echo "Linux desktop builds (optional): dist/installers/*.AppImage"
echo "macOS: use this script or a Homebrew tap — no signed .dmg yet."

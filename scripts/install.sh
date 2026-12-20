#!/bin/sh
# Installs the latest sequill-cli release for macOS or Linux into ~/.local/bin (or $INSTALL_DIR).
#   curl -fsSL https://raw.githubusercontent.com/adixoo/sequill-cli/master/scripts/install.sh | sh
set -eu
REPO="${SEQUILL_CLI_REPO:-adixoo/sequill-cli}"
INSTALL_DIR="${INSTALL_DIR:-$HOME/.local/bin}"

case "$(uname -s)-$(uname -m)" in
  Darwin-arm64) target=aarch64-apple-darwin ;;
  Darwin-x86_64) target=x86_64-apple-darwin ;;
  Linux-x86_64) target=x86_64-unknown-linux-gnu ;;
  *) echo "No sequill-cli build for $(uname -s) $(uname -m); build it from source (see README)." >&2; exit 1 ;;
esac

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
curl -fsSL "https://github.com/$REPO/releases/latest/download/sequill-cli-$target.tar.gz" -o "$tmp/cli.tar.gz"
tar -xzf "$tmp/cli.tar.gz" -C "$tmp"
mkdir -p "$INSTALL_DIR"
install -m 755 "$tmp/sequill-cli" "$INSTALL_DIR/sequill-cli"
echo "Installed $("$INSTALL_DIR/sequill-cli" version)"
case ":$PATH:" in
  *":$INSTALL_DIR:"*) ;;
  *) echo "Add $INSTALL_DIR to your PATH to run sequill-cli from anywhere." ;;
esac

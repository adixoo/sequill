#!/bin/sh
# Installs or updates sequill-cli for macOS or Linux in ~/.local/bin (or $INSTALL_DIR).
#   curl -fsSL https://raw.githubusercontent.com/adixoo/sequill/master/apps/cli/scripts/install.sh | sh
set -eu
REPO="${SEQUILL_CLI_REPO:-adixoo/sequill}"
INSTALL_DIR="${INSTALL_DIR:-$HOME/.local/bin}"
exe="$INSTALL_DIR/sequill-cli"

if [ -t 1 ]; then b='\033[1m' c='\033[36m' g='\033[32m' r='\033[31m' n='\033[0m'; else b='' c='' g='' r='' n=''; fi
step() { printf "  ${c}>${n} %s\n" "$1"; }
done_() { printf "  ${g}+${n} %s\n" "$1"; }
fail() { printf "\n  ${r}Install failed: %s${n}\n\n" "$1" >&2; exit 1; }
version() { "$exe" --version | sed 's/^sequill-cli *//'; }

printf "\n  ${b}sequill-cli installer${n}\n\n"

case "$(uname -s)-$(uname -m)" in
  Darwin-arm64) target=aarch64-apple-darwin ;;
  Darwin-x86_64) target=x86_64-apple-darwin ;;
  Linux-x86_64) target=x86_64-unknown-linux-gnu ;;
  *) fail "there's no build for $(uname -s) $(uname -m) yet; build it from source (see the README)." ;;
esac

# Restart a running web server after the update so it runs the new version.
old='' port=''
if [ -x "$exe" ]; then
  old="$(version 2>/dev/null || true)"
  status="$("$exe" status 2>/dev/null || true)"
  case "$status" in
    *'"running":true'*)
      port="$(printf '%s' "$status" | sed -n 's/.*"port":\([0-9]*\).*/\1/p')"
      step "Stopping the running web server for the update"
      "$exe" stop >/dev/null 2>&1 || true ;;
  esac
fi

step "Downloading the latest release from github.com/$REPO"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
curl -fsSL "https://github.com/$REPO/releases/latest/download/sequill-cli-$target.tar.gz" -o "$tmp/cli.tar.gz" \
  || fail "couldn't download it. Check your internet connection and try again."
tar -xzf "$tmp/cli.tar.gz" -C "$tmp"
mkdir -p "$INSTALL_DIR"
install -m 755 "$tmp/sequill-cli" "$exe"

new="$(version)"
if [ -z "$old" ]; then done_ "Installed sequill-cli $new"
elif [ "$old" = "$new" ]; then done_ "sequill-cli $new is already the latest; reinstalled it"
else done_ "Updated sequill-cli $old -> $new"; fi

if [ -n "$port" ]; then
  "$exe" start --port "$port" >/dev/null
  done_ "Restarted the web server at http://127.0.0.1:$port"
fi

case ":$PATH:" in
  *":$INSTALL_DIR:"*) run=sequill-cli ;;
  *)
    run="$exe"
    printf "\n  ${b}Add it to your PATH${n} to run sequill-cli from anywhere:\n"
    printf "    ${c}echo 'export PATH=\"%s:\$PATH\"' >> ~/.profile${n}  (then open a new terminal)\n" "$INSTALL_DIR" ;;
esac

printf "\n  ${b}sequill-cli is installed. Next:${n}\n"
printf "    ${c}%s ui${n}                          open the web UI\n" "$run"
printf "    ${c}%s guide${n}                       the manual for AI agents\n" "$run"
printf "    ${c}%s install-skill --agent all${n}   teach your AI agents every command\n" "$run"
printf "    ${c}%s update${n}                      update to the latest release\n\n" "$run"

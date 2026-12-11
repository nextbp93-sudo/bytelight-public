#!/usr/bin/env bash
set -euo pipefail

# Deploy committed app packages from the house's writable checkout.
# --phone publishes a client-only change without restarting the server.

LIVE_ROOT="/opt/bytelight"
SERVICE="bytelight.service"
HEALTH_URL="${BYTELIGHT_HEALTH_URL:-http://127.0.0.1:3002/api/health}"
PHONE_URL="http://127.0.0.1:3002/"
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd -- "$SCRIPT_DIR/.." && pwd)"

die() {
  echo "deploy-live: $*" >&2
  exit 1
}

case "${1:-}" in
  '') targets=(packages/shared packages/frontend packages/phone packages/backend) ;;
  --phone) targets=(packages/phone/dist) ;;
  --backend) targets=(packages/shared packages/backend) ;;
  *) die "usage: $0 [--phone|--backend]" ;;
esac
[[ $# -le 1 ]] || die "usage: $0 [--phone|--backend]"
[[ "$(id -un)" == "bytelight" ]] || die "run as the bytelight service account"
[[ -d "$REPO_ROOT/.git" ]] || die "run this from the writable Git checkout"
[[ -f "$LIVE_ROOT/bytelight.yaml" ]] || die "live config is missing at $LIVE_ROOT/bytelight.yaml"
[[ -d "$LIVE_ROOT/data" ]] || die "live data directory is missing at $LIVE_ROOT/data"
for target in "${targets[@]}"; do
  [[ -d "$LIVE_ROOT/$target" && -w "$LIVE_ROOT/$target" ]] ||
    die "$LIVE_ROOT/$target is not writable"
done
command -v rsync >/dev/null || die "rsync is required"
command -v npm >/dev/null || die "npm is required"
command -v flock >/dev/null || die "flock is required"
[[ -d "$LIVE_ROOT/backups" && -w "$LIVE_ROOT/backups" ]] || die "live backups directory is not writable"
exec 9>"$LIVE_ROOT/backups/.package-deploy.lock"
flock -n 9 || die "another Bytelight deploy is running"

COMMIT="$(git -C "$REPO_ROOT" rev-parse --verify HEAD)"
STAGING="$(mktemp -d /tmp/bytelight-deploy.XXXXXX)"
PUBLISHING=0
RESTARTED=0
SYNC_OPTIONS=(-a --delete-delay --delay-updates
  --exclude='.git/' --exclude='.env' --exclude='.mcp.json'
  --exclude='AGENTS.md' --exclude='CLAUDE.md' --exclude='bytelight.yaml'
  --exclude='data/' --exclude='logs/' --exclude='backups/'
  --exclude='node_modules/' --exclude='*.key' --exclude='*.pem'
  --exclude='dist.next/' --exclude='dist.prev/'
  --filter='P /dist/assets/***' --filter='P /assets/***')
cleanup() {
  local status=$?
  if (( status != 0 && PUBLISHING )); then
    echo "Deploy failed, restoring previous application files" >&2
    for target in "${targets[@]}"; do
      if ! rsync "${SYNC_OPTIONS[@]}" "$STAGING/previous/$target/" "$LIVE_ROOT/$target/"; then
        echo "Rollback copy failed. Previous files are in $STAGING/previous" >&2
        return "$status"
      fi
    done
    if (( RESTARTED )); then
      sudo -n /usr/bin/systemctl restart "$SERVICE" || true
    fi
  fi
  case "$STAGING" in
    /tmp/bytelight-deploy.*) rm -rf -- "$STAGING" ;;
    *) echo "deploy-live: refusing to remove unexpected staging path: $STAGING" >&2 ;;
  esac
}
trap cleanup EXIT

echo "Deploying committed HEAD ${COMMIT:0:12}"
git -C "$REPO_ROOT" archive "$COMMIT" | tar -x -C "$STAGING"

# Backend packages share the live dependency tree. A prebuilt phone bundle
# is self-contained and can publish without changing live dependencies.
if [[ "${1:-}" != --phone ]]; then
  for file in package.json package-lock.json; do
    cmp -s "$STAGING/$file" "$LIVE_ROOT/$file" ||
      die "$file differs from live. Deploy the dependency change separately first."
  done
fi

echo "Installing isolated staging dependencies"
# npm 11 reads the checkout's dependency overrides consistently on this host.
if [[ "${1:-}" == --phone ]]; then
  (
    cd "$STAGING"
    npm exec --yes --package=npm@11.8.0 -- npm ci --include=dev --workspace=packages/shared --workspace=packages/phone
    npm run build --workspace=packages/shared
    npm run build --workspace=packages/phone
  )
elif [[ "${1:-}" == --backend ]]; then
  (
    cd "$STAGING"
    npm exec --yes --package=npm@11.8.0 -- npm ci --include=dev --workspace=packages/shared --workspace=packages/backend
    npm run build --workspace=packages/shared
    npm run build --workspace=packages/backend
  )
else
  (
    cd "$STAGING"
    npm exec --yes --package=npm@11.8.0 -- npm ci --include=dev --onnxruntime-node-install-cuda=skip
    npm run build
  )
fi

for target in "${targets[@]}"; do
  mkdir -p "$STAGING/previous/$target"
  rsync "${SYNC_OPTIONS[@]}" "$LIVE_ROOT/$target/" "$STAGING/previous/$target/"
done
PUBLISHING=1
for target in "${targets[@]}"; do
  rsync "${SYNC_OPTIONS[@]}" "$STAGING/$target/" "$LIVE_ROOT/$target/"
done

if [[ "${1:-}" != --phone ]]; then
  RESTARTED=1
  sudo -n /usr/bin/systemctl restart "$SERVICE"
fi

for attempt in {1..30}; do
  phone_ok=1
  if [[ "${1:-}" != --backend ]]; then
    cmp -s <(curl -fsS --max-time 2 "$PHONE_URL") "$STAGING/packages/phone/dist/index.html" || phone_ok=0
  fi
  if curl -fsS --max-time 2 "$HEALTH_URL" >/dev/null && (( phone_ok )); then
    echo "Live and healthy: ${COMMIT}"
    exit 0
  fi
  sleep 1
done

die "service restarted but health did not recover at $HEALTH_URL"

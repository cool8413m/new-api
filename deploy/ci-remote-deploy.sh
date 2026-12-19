#!/usr/bin/env bash
set -euo pipefail

RELEASE_ID="${RELEASE_ID:?RELEASE_ID is required}"
DEPLOY_ARCHIVE="${DEPLOY_ARCHIVE:?DEPLOY_ARCHIVE is required}"
DEPLOY_PATH="${DEPLOY_PATH:-/opt/new-api}"
DEPLOY_BACKEND_SERVICE="${DEPLOY_BACKEND_SERVICE:-}"
DEPLOY_FRONTEND_SERVICE="${DEPLOY_FRONTEND_SERVICE:-}"
DEPLOY_BACKEND_RESTART_COMMAND="${DEPLOY_BACKEND_RESTART_COMMAND:-}"
DEPLOY_FRONTEND_RESTART_COMMAND="${DEPLOY_FRONTEND_RESTART_COMMAND:-}"

if [ ! -f "$DEPLOY_ARCHIVE" ]; then
  echo "Release archive not found: $DEPLOY_ARCHIVE" >&2
  exit 1
fi

RELEASE_DIR="$DEPLOY_PATH/releases/$RELEASE_ID"
SHARED_FRONTEND="$DEPLOY_PATH/shared/frontend"
mkdir -p "$DEPLOY_PATH/releases" "$SHARED_FRONTEND/data"

preserve_file() {
  local source="$1"
  local target="$2"
  if [ -f "$source" ] && [ ! -f "$target" ]; then
    cp -p "$source" "$target"
  fi
}

# Preserve runtime-only files from the previous layout before switching to
# release symlinks. The frontend .env.local and SEO data must survive deploys.
if [ -d "$DEPLOY_PATH/frontend" ] && [ ! -L "$DEPLOY_PATH/frontend" ]; then
  preserve_file "$DEPLOY_PATH/frontend/.env.local" "$SHARED_FRONTEND/.env.local"
  preserve_file "$DEPLOY_PATH/frontend/data/seo-config.json" "$SHARED_FRONTEND/data/seo-config.json"
fi
if [ -L "$DEPLOY_PATH/frontend" ]; then
  CURRENT_FRONTEND="$(readlink -f "$DEPLOY_PATH/frontend" || true)"
  if [ -n "$CURRENT_FRONTEND" ] && [ -d "$CURRENT_FRONTEND" ]; then
    preserve_file "$CURRENT_FRONTEND/.env.local" "$SHARED_FRONTEND/.env.local"
    preserve_file "$CURRENT_FRONTEND/data/seo-config.json" "$SHARED_FRONTEND/data/seo-config.json"
  fi
fi

rm -rf "$RELEASE_DIR"
mkdir -p "$RELEASE_DIR"
tar -xzf "$DEPLOY_ARCHIVE" -C "$RELEASE_DIR"

if [ ! -x "$RELEASE_DIR/backend/new-api" ] || [ ! -d "$RELEASE_DIR/frontend/.next" ]; then
  echo "Release archive is missing backend/new-api or frontend/.next" >&2
  exit 1
fi
chmod +x "$RELEASE_DIR/backend/new-api"

if [ -f "$SHARED_FRONTEND/.env.local" ]; then
  ln -sfn "$SHARED_FRONTEND/.env.local" "$RELEASE_DIR/frontend/.env.local"
else
  rm -f "$RELEASE_DIR/frontend/.env.local"
fi

rm -rf "$RELEASE_DIR/frontend/data"
ln -sfn "$SHARED_FRONTEND/data" "$RELEASE_DIR/frontend/data"

move_legacy_dir() {
  local target="$1"
  if [ -e "$target" ] && [ ! -L "$target" ]; then
    mv "$target" "$target.legacy.$(date +%s)"
  fi
}

move_legacy_dir "$DEPLOY_PATH/backend"
move_legacy_dir "$DEPLOY_PATH/frontend"

ln -sfn "$RELEASE_DIR/backend" "$DEPLOY_PATH/backend.next"
mv -Tf "$DEPLOY_PATH/backend.next" "$DEPLOY_PATH/backend"
ln -sfn "$RELEASE_DIR/frontend" "$DEPLOY_PATH/frontend.next"
mv -Tf "$DEPLOY_PATH/frontend.next" "$DEPLOY_PATH/frontend"

run_restart() {
  local label="$1"
  local command="$2"
  local service="$3"
  if [ -n "$command" ]; then
    echo "Restarting ${label} via configured command"
    bash -lc "$command"
    return
  fi
  if [ -z "$service" ]; then
    return
  fi
  echo "Restarting ${label} service: ${service}"
  if [ "$(id -u)" -eq 0 ]; then
    systemctl restart "$service"
  elif command -v sudo >/dev/null 2>&1; then
    sudo -n systemctl restart "$service"
  else
    systemctl restart "$service"
  fi
}

if [ -x "$DEPLOY_PATH/hooks/after-deploy.sh" ]; then
  echo "Running deploy hook: $DEPLOY_PATH/hooks/after-deploy.sh"
  RELEASE_ID="$RELEASE_ID" DEPLOY_PATH="$DEPLOY_PATH" "$DEPLOY_PATH/hooks/after-deploy.sh"
else
  run_restart "backend" "$DEPLOY_BACKEND_RESTART_COMMAND" "$DEPLOY_BACKEND_SERVICE"
  run_restart "frontend" "$DEPLOY_FRONTEND_RESTART_COMMAND" "$DEPLOY_FRONTEND_SERVICE"
fi

CURRENT_RELEASE="$(readlink -f "$DEPLOY_PATH/frontend" || true)"
CURRENT_RELEASE_ID=""
if [ -n "$CURRENT_RELEASE" ]; then
  CURRENT_RELEASE_ID="$(basename "$(dirname "$CURRENT_RELEASE")")"
fi
if [ -n "$CURRENT_RELEASE_ID" ] && [ -d "$DEPLOY_PATH/releases" ]; then
  ls -1dt "$DEPLOY_PATH/releases"/* 2>/dev/null | tail -n +6 | while read -r old; do
    if [ "$(basename "$old")" != "$CURRENT_RELEASE_ID" ]; then
      rm -rf "$old"
    fi
  done
fi

rm -f "$DEPLOY_ARCHIVE"
echo "Deployed release ${RELEASE_ID} to ${DEPLOY_PATH}"

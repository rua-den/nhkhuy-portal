#!/usr/bin/env bash
# Stage a clean pinned Playroom release. Never activate, restart or change Caddy.
set -euo pipefail

expected=53b5199142b580d7f78af5f04ed1874c051859cb
repo=https://github.com/rua-den/playroom.git
script_dir="$(CDPATH='' cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
if [[ $# != 1 || "$1" != /* || -e "$1" ]]; then
    printf 'Usage: %s /absolute/path/to/new-release\n' "$0" >&2
    exit 2
fi
destination=$1
umask 022
mkdir -- "$destination"
trap 'printf "Prepare failed. Unactivated staging directory: %s\n" "$destination" >&2' ERR
git -C "$destination" init -q
git -C "$destination" fetch --no-tags --depth=1 "$repo" "$expected"
git -C "$destination" -c advice.detachedHead=false checkout -q --detach FETCH_HEAD
[[ $(git -C "$destination" rev-parse HEAD) == "$expected" ]]
install -m 0644 "$script_dir/app.py" "$destination/portal_playroom.py"
(
    cd "$destination"
    uv sync --locked --no-dev --python 3.12
    cd frontend
    npm ci --no-audit --no-fund
    npm run build
)
printf 'Prepared %s; verify before switching current.\n' "$destination"

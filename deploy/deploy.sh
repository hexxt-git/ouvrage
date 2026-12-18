#!/usr/bin/env bash
# Lives at ~/ouvrage/deploy.sh on the server, the only command the CI's SSH key may run.
# Usage: deploy.sh <commit sha>, with a ghcr.io token on stdin.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"

sha=${SSH_ORIGINAL_COMMAND:-${1:-}}
if [[ ! $sha =~ ^[0-9a-f]{40}$ ]]; then
    echo "expected a commit sha" >&2
    exit 2
fi

exec 9>.lock
flock 9

DOCKER_CONFIG=$(mktemp -d)
export DOCKER_CONFIG
trap 'rm -rf "$DOCKER_CONFIG"' EXIT
docker login ghcr.io --username github --password-stdin

stack() {
    TAG=$1 docker compose --file "releases/$1.yml" --env-file .env "${@:2}"
}

mkdir -p releases
curl -fsSL --retry 3 "https://raw.githubusercontent.com/hexxt-git/ouvrage/$sha/deploy/compose.yml" -o "releases/$sha.yml"

stack "$sha" pull --quiet
stack "$sha" run --rm -T server node dist/migrate.js </dev/null
stack "$sha" run --rm -T server node dist/seed.js </dev/null

previous=$(cat current 2>/dev/null || true)
if ! stack "$sha" up --detach --wait --wait-timeout 180 --remove-orphans; then
    stack "$sha" logs --tail 60 server web >&2 || true
    if [[ -n $previous && $previous != "$sha" ]]; then
        echo "failed: going back to $previous" >&2
        stack "$previous" up --detach --wait --wait-timeout 180 --remove-orphans
    fi
    exit 1
fi

echo "$sha" >current
find releases -name "*.yml" ! -name "$sha.yml" ! -name "${previous:-none}.yml" -delete
# Keeps a day of images, so going back stays quick.
docker image prune --all --force --filter "until=24h" >/dev/null
echo "deployed $sha"

#!/usr/bin/env bash
set -euo pipefail

suite=${1:?Expected browser suite name}
base=${2:-http://127.0.0.1:8765/web/}
cd "$(dirname "$0")/.."

run() {
  printf '\n== %s ==\n' "$1"
  local name=$1
  shift
  node "scripts/smoke-$name.cjs" "$base" "$@"
}

case "$suite" in
  navigation)
    node scripts/check-pinyin.cjs
    run exploration
    run web
    ;;
  group-motion-*) run group-motion "${suite#group-motion-}/4" ;;
  groups-mobile) run groups mobile ;;
  groups-desktop) run groups desktop ;;
  groups-mobile-slow-return) run groups mobile marker ;;
  terrain)
    node scripts/check-map-motion-clock.cjs
    run lake-entry
    run map-transitions
    ;;
  map-labels) run map-labels ;;
  extent-*) run map-framing "$suite" ;;
  scenic-desktop)
    node scripts/check-sightline.cjs
    run sightline
    run map-framing "$suite"
    ;;
  scenic-*) run map-framing "$suite" ;;
  satellite-seams) run satellite-seams ;;
  saddles-mobile) run saddles mobile ;;
  saddles-desktop) run saddles desktop ;;
  layout)
    run mobile-canvas
    run typography
    run geography-index
    ;;
  content)
    run landmark-elevations
    run landmark-photos
    run added-atlas-landmarks
    run genie-south
    ;;
  *) printf 'Unknown browser suite: %s\n' "$suite" >&2; exit 2 ;;
esac

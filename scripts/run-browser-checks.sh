#!/usr/bin/env bash
set -euo pipefail

suite=${1:?Expected browser suite name}
base=${2:-http://127.0.0.1:8765/web/}
cd "$(dirname "$0")/.."

run() {
  printf '\n== %s ==\n' "$1"
  local name=$1 started=$SECONDS
  shift
  node "scripts/smoke-$name.cjs" "$base" "$@"
  printf 'Completed %s in %ss\n' "$name" "$((SECONDS-started))"
}

case "$suite" in
  navigation)
    node scripts/check-pinyin.cjs
    run exploration
    run web
    ;;
  navigation-mobile|navigation-desktop|navigation-reference) run web "${suite#navigation-}" ;;
  exploration) node scripts/check-pinyin.cjs; run exploration ;;
  group-motion-mobile-*) run group-motion "${suite##*-}/3" mobile ;;
  group-motion-desktop-*) run group-motion "${suite##*-}/5" desktop ;;
  group-motion-*) run group-motion "${suite#group-motion-}/4" ;;
  groups-mobile) run groups mobile ;;
  groups-desktop) run groups desktop ;;
  groups-mobile-slow-return) run groups mobile marker ;;
  terrain)
    node scripts/check-map-motion-clock.cjs
    run reduced-motion
    run lake-entry
    run map-transitions
    ;;
  map-labels) run map-labels ;;
  paper-labels) run paper-labels ;;
  extents) for size in desktop mobile short flat; do run map-framing "extent-$size"; done ;;
  extent-*) run map-framing "$suite" ;;
  scenic-desktop)
    node scripts/check-sightline.cjs
    run sightline
    run map-framing "$suite"
    ;;
  scenic-*) run map-framing "$suite" ;;
  satellite-seams) run satellite-seams ;;
  terrain-blocks) run terrain-blocks ;;
  group-render) node scripts/measure-group-render.cjs "$base" ;;
  startup) node scripts/measure-startup.cjs "$base" ;;
  returns) node scripts/measure-return.cjs "$base" ;;
  mobile-viewport) run mobile-viewport ;;
  saddles) run saddles mobile; run saddles desktop ;;
  saddles-mobile) run saddles mobile ;;
  saddles-desktop) run saddles desktop ;;
  layout)
    run mobile-canvas
    run mobile-viewport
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

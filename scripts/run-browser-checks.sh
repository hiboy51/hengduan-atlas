#!/usr/bin/env bash
set -euo pipefail

suite=${1:?Expected browser suite name}
base=${2:-http://127.0.0.1:8765/web/}
cd "$(dirname "$0")/.."

run() {
  local name=$1 started=$SECONDS label=$1
  shift
  local arg
  for arg in "$@"; do label="$label-$arg"; done
  printf '\n== %s ==\n' "$label"
  node "scripts/smoke-$name.cjs" "$base" "$@"
  printf 'Completed %s in %ss\n' "$label" "$((SECONDS-started))"
}

case "$suite" in
  navigation)
    node scripts/check-pinyin.cjs
    run exploration
    run web
    ;;
  navigation-mobile|navigation-desktop|navigation-reference) run web "${suite#navigation-}" ;;
  exploration) node scripts/check-pinyin.cjs; run exploration; run appearance ;;
  trails) run trails ;;
  chapters) run chapters; run chapter-touch ;;
  west-sichuan) run west-sichuan ;;
  group-motion-mobile-*) run group-motion "${suite##*-}/3" mobile ;;
  group-motion-desktop-*) run group-motion "${suite##*-}/5" desktop ;;
  group-motion-*) run group-motion "${suite#group-motion-}/4" ;;
  groups-mobile) run groups mobile ;;
  groups-desktop) run groups desktop ;;
  groups-desktop-links) run groups desktop links ;;
  # Give the two animated cold starts their own fresh browser and timing.
  groups-desktop-details) run groups desktop marker; run groups desktop controls ;;
  groups-mobile-slow-return) run groups mobile marker ;;
  morning-relief) run morning-relief ;;
  relief-focus)
    node scripts/check-atlas-mask.cjs
    run relief-focus
    run range-segment
    run geography-index
    ;;
  national-view) run national-view ;;
  sound) run sound ;;
  ui-motion) run ui-motion ;;
  terrain)
    node scripts/check-map-motion-clock.cjs
    run reduced-motion
    run lake-entry
    run map-transitions
    ;;
  map-labels) run map-labels; run paper-labels; run dense-groups ;;
  basin-framing) run basin-framing ;;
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
  loading) run loading ;;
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

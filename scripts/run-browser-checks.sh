#!/usr/bin/env bash
set -euo pipefail

# Print the real command expansion for the coverage contract, without launching Chromium.
if [[ ${1:-} == --list ]]; then
  shift
  node() { printf '%s\n' "$*"; }
fi
suite=${1:?Expected browser suite name}
base=${2:-http://127.0.0.1:8890/}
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

# Keep these calls in the data lane even when the full matrix is not used.
profiles() {
  run saddles mobile
  run saddles desktop
  run saddles all --2d
}

footprints() {
  node scripts/test-satellite-footprint.cjs "$base"
}

case "$suite" in
  release-smoke) run release ;;
  navigation)
    node scripts/check-pinyin.cjs
    run exploration
    run web
    ;;
  navigation-reference-*) run web "${suite#navigation-}" ;;
  navigation-mobile|navigation-desktop|navigation-reference) run web "${suite#navigation-}" ;;
  exploration) node scripts/check-pinyin.cjs; run exploration; run navigation; run appearance ;;
  trails) run trails ;;
  road-imagery) run road-imagery ;;
  road-navigation) run scenic-roads; run scenic-roads --2d ;;
  locator-neighbors|locator-groups) run "$suite" ;;
  chapters) run chapters; run chapter-touch ;;
  west-sichuan) run west-sichuan ;;
  flight-*)
    [[ $suite =~ ^flight-(desktop|mobile)-([1-9][0-9]*)-of-([1-9][0-9]*)$ ]] || exit 2
    run group-motion "${BASH_REMATCH[2]}/${BASH_REMATCH[3]}" "${BASH_REMATCH[1]}"
    ;;
  group-motion-mobile-*) run group-motion "${suite##*-}/3" mobile ;;
  group-motion-desktop-*) run group-motion "${suite##*-}/5" desktop ;;
  group-motion-*) run group-motion "${suite#group-motion-}/4" ;;
  groups-mobile) run groups mobile ;;
  groups-desktop) run groups desktop ;;
  groups-desktop-links|groups-desktop-controls|groups-desktop-marker) run groups desktop "${suite#groups-desktop-}" ;;
  groups-mobile-links|groups-mobile-controls|groups-mobile-marker-normal) run groups mobile "${suite#groups-mobile-}" ;;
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
  transitions-*) run map-transitions "${suite#transitions-}" ;;
  terrain|terrain-entry)
    node scripts/check-map-motion-clock.cjs
    run reduced-motion
    run lake-entry
    if [[ $suite == terrain ]]; then run map-transitions; fi
    ;;
  map-labels) run map-labels; run paper-labels; run dense-groups ;;
  basin-framing) run basin-framing ;;
  paper-labels) run paper-labels ;;
  extents) for size in desktop mobile short flat; do run map-framing "extent-$size"; done ;;
  extent-*) run map-framing "$suite" ;;
  scenic-views-desktop) run map-framing scenic-desktop ;;
  scenic-desktop|sightlines)
    node scripts/check-sightline.cjs
    run sightline
    if [[ $suite == scenic-desktop ]]; then run map-framing "$suite"; fi
    ;;
  scenic-*) run map-framing "$suite" ;;
  satellite-seams) run satellite-seams ;;
  satellite-seams-desktop|satellite-seams-mobile) run satellite-seams "--${suite#satellite-seams-}" ;;
  terrain-blocks) run terrain-blocks ;;
  group-render) node scripts/measure-group-render.cjs "$base" ;;
  loading) run loading ;;
  startup) node scripts/measure-startup.cjs "$base" ;;
  returns) node scripts/measure-return.cjs "$base" ;;
  mobile-viewport) run mobile-viewport ;;
  saddles) profiles ;;
  saddles-mobile) run saddles mobile ;;
  saddles-desktop) run saddles desktop ;;
  layout-mobile) run mobile-canvas; run mobile-viewport ;;
  layout-typography) run typography ;;
  layout-geography) run geography-index ;;
  content-photos) run landmark-photos; run source-reader ;;
  content-atlas) run landmark-elevations; run added-atlas-landmarks; run genie-south; footprints ;;
  satellite-footprint) footprints ;;
  reader-paths) run source-reader --2d; run photo-filters; run photo-filters --2d; run photo-original; run yala-views; run siguniang ;;
  journal) run journal ;;
  journey-links) run journey-guide; run trail-links ;;
  settlements) run settlement-routes --lixiao ;;
  destinations) node scripts/check-saved-catalog.cjs; run destinations; run destinations --2d ;;
  layout)
    run mobile-canvas
    run mobile-viewport
    run typography
    run geography-index
    ;;
  content)
    run landmark-elevations
    run landmark-photos
    run source-reader
    run added-atlas-landmarks
    run genie-south
    footprints
    run satellite-seams --desktop
    run satellite-seams --mobile
    profiles
    ;;
  *) printf 'Unknown browser suite: %s\n' "$suite" >&2; exit 2 ;;
esac

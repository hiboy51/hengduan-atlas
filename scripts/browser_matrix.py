"""Optional full local RC regression. Split at fresh-page boundaries, never inside a round trip."""
import json

# The old 1–5 and 1–3 local shortcuts keep their original meaning. The full plan supplies
# both numbers so changing the parallelism cannot silently leave a gap.
FLIGHTS = {'desktop': 8, 'mobile': 4}
SUITES = [
    *(f'flight-{device}-{n}-of-{count}' for device, count in FLIGHTS.items()
      for n in range(1, count + 1)),
    'groups-desktop-links', 'groups-desktop-controls', 'satellite-seams-desktop',
    'transitions-desktop', 'transitions-history', 'scenic-views-desktop',
    'navigation-reference-views', 'navigation-reference-directory',
    'groups-mobile-links', 'groups-mobile-controls', 'transitions-mobile',
    'navigation-reference-startup', 'terrain-entry', 'content-photos',
    'layout-mobile', 'layout-typography', 'layout-geography',
    'map-labels', 'groups-desktop-marker', 'sightlines', 'satellite-seams-mobile',
    'road-imagery', 'road-navigation', 'reader-paths', 'journal', 'settlements',
    'journey-links', 'destinations',
    'west-sichuan', 'groups-mobile-slow-return', 'groups-mobile-marker-normal',
    'content-atlas', 'loading', 'chapters', 'basin-framing', 'exploration',
    'navigation-desktop', 'scenic-mobile', 'extents', 'saddles', 'navigation-mobile', 'trails',
]

if __name__ == '__main__':
    print(json.dumps({'suite': SUITES}, separators=(',', ':')))

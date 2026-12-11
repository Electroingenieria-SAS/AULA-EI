# PACO V33 — Campus 2.5D paper craft (preview)

## Preview
Checkout this branch, start the usual Aula EI development server and open `/AULA-EI/events/paco/index.html?qa=1&paper=1`. The normal game is unchanged without the paper flag. QA runs do not save or rank.

## Package
- `public/events/paco/paper-campus.js`: deterministic layered Canvas assets, 2× static art cache, twelve independent tree canopies, trunk-anchored collision footprints and generated mask, static depth silhouettes, water animation, and story-driven winter decorations.
- `game.js`: renderer integration, depth selection, seasonal states and legacy fallback.
- `index.html`: preview module script before game initialization.
- `scripts/test-paco-browser.mjs`: added QA checks for world size, solid buildings, portals, NPC placement, seasonal states and interior fallback.

World coordinates 1408 × 1056 remain unchanged. Original portal coordinates and mission identifiers are retained. Existing PACO and NPC sprites, interior maps and save format are not replaced. The twelve tree trunks have new 28 × 20 footprints; the other original collision polygons are preserved and baked to the new mask. Visual depth and physical collision are independent. The movement of the canopy never alters its footprint.

Seasonal stages: original story state before musical unlock; illuminated garlands and lamps after the first song; increased snow after completion of the library mission. Winter assets remain visual and cannot block a portal. Reduced-motion uses a static time base; eco quality suppresses water animation and decorative glow pulses.

## Release gate
Review the actual rendered map, door transitions, quest objects and mobile viewport in Chromium before making paper mode the default. Do not merge or deploy merely because the branch exists. This is a vector-art prototype, not a final hand-rendered raster asset set. Interior and character conversion are out of scope.

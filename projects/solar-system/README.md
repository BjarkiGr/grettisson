# Solar System

A real-time orrery of the solar system, driven by an actual
planetary ephemeris rather than a cartoon. Pure HTML, CSS and
vanilla JavaScript ES modules — no frameworks, no build step, no
backend, and no network calls. Everything runs locally in your
browser.

Part of the grettisson.is project collection.

## Why the positions are real

Planet positions come from the **JPL "Approximate Positions of
the Major Planets"** Keplerian elements (E. M. Standish), valid
roughly 1800 AD – 2050 AD. Every element carries its own linear
rate per Julian century, so the whole system drifts correctly
instead of repeating a fixed animation.

`src/astro.js` solves Kepler's equation by Newton-Raphson for
each body at each instant, then rotates the result into
heliocentric ecliptic coordinates. The smoke test checks this
against published events rather than against the code's own
output:

| Check | Result |
| --- | --- |
| Earth at perihelion, 3 Jan 2000 | 0.98331 AU (real: 0.98329) |
| Earth perihelion / aphelion | 0.9833 / 1.0167 AU |
| Kepler's third law, all 9 bodies | within 1% of the real periods |
| Mars retrograde, 2020 | 10 Sep – 14 Nov (real: same) |
| Jupiter–Saturn Great Conjunction | 22 Dec 2020, 0.100° apart |
| Jupiter opposition | 20 Aug 2021 |
| Mars opposition | 8 Dec 2022, 0.550 AU |

## Features

- **Time machine** — scrub to any date, play, pause, step, or run
  from real time up to ~870 years per second. Reverse is just a
  negative speed.
- **3D camera** — drag to orbit, scroll or pinch to zoom,
  shift-drag to pan, double-click a planet to fly to it.
- **Scale controls** — true scale is unusable on a screen (Neptune
  is 30 AU out and the Sun is 0.0047 AU across), so distances are
  compressed with a power law and body sizes get their own
  exaggerated scale. Both are sliders.
- **22 moons** — Earth's Moon, the Galilean moons, Titan, Triton,
  Charon and more, orbiting in their planet's equatorial plane.
  Uranus's 98° tilt is therefore visible: its moons ride around it
  sideways. Triton orbits backwards, as it really does.
- **Saturn's rings** and Uranus's, drawn as annuli in the correct
  plane so they open up or turn edge-on as the camera moves.
- **Day and night** — each planet is shaded with its gradient
  pushed towards the Sun, so you see real crescent and gibbous
  phases.
- **Retrograde motion** — a live plot of a planet's apparent path
  against the stars. The loops *are* retrograde motion, drawn
  rather than described.
- **Sky events** — upcoming conjunctions and oppositions, found
  by scanning the ephemeris and refining each minimum.
- **Asteroid and Kuiper belts**, a procedural starfield, motion
  trails and an ecliptic grid.
- **Details panel** with real physical data plus live distance,
  ecliptic coordinates and illuminated fraction.
- **PNG screenshot**, keyboard shortcuts, and settings that
  persist in localStorage.

## Running it

The app uses ES modules, so it must be served over HTTP — it will
not work from `file://`. From the repository root, use any static
server:

- VS Code **Live Server** (already configured for port 5501 in
  this repo), then open `http://127.0.0.1:5501/projects/solar-system/`.
- Or `npx serve .` and open the printed URL plus
  `/projects/solar-system/`.

## Controls

| Action | How |
| --- | --- |
| Orbit the camera | drag |
| Zoom | scroll, or pinch on touch |
| Pan | shift-drag |
| Select a body | click |
| Fly to a body | double-click |
| Play / pause | `Space` |
| Step time | `←` / `→` |
| Faster / slower | `+` / `−` |
| Jump to today | `N` |
| Follow selection | `F` |
| Reset camera | `R` |
| Orbits / labels / moons | `O` / `L` / `M` |
| Screenshot | `P` |
| Select a planet | `0`–`9` |
| Keyboard help | `?` |

## Accuracy and limits

Honest notes about what this is and is not:

- The JPL linear-element set is good to a few arcminutes over
  1800–2050 AD. Outside that window it degrades, and it is not
  suitable for serious ephemeris work — use JPL's SPICE kernels
  for that.
- Time is handled as TT with a constant leap-second offset. The
  real offset changes, so very old or very distant dates carry a
  small error.
- Moons use circular orbits in the planet's equatorial plane, at
  exaggerated separations. Their *phases* are not accurate.
- Body sizes are exaggerated by default so the system is visible;
  the **True sizes** toggle switches to real proportions, which
  makes everything but the Sun nearly invisible.
- No atmospheric rendering, no oblateness, no eclipse modelling.

## Tests

```
node projects/solar-system/test/astro-smoke.mjs
node projects/solar-system/test/sky-smoke.mjs
node projects/solar-system/test/display-smoke.mjs
node projects/solar-system/test/dom-smoke.mjs
node projects/solar-system/test/app-smoke.mjs
```

Or `npm test` from this directory. The astronomy, sky-event and
scaling modules are pure maths with no DOM access, so they are
tested directly in Node; `dom-smoke.mjs` runs the panel renderers
against a stub DOM and checks that every element id the app
reaches for actually exists in `index.html`; `app-smoke.mjs`
boots the whole application against a stubbed document, canvas
and `requestAnimationFrame`, then drives the controls, keyboard
and pointer handlers to prove the wiring holds together.

That last suite earned its keep: it caught a crash in the ring
renderer that no other test could see, because `ringRadii()`
returned radii without the colour the renderer asked for.
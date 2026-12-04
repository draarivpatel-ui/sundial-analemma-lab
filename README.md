# SundialAnalemmaLab

**Equation-of-Time Equatorial & Horizontal Sundial CAD Kit** — a zero-dependency, local-only parametric sundial laboratory and printable CAD generator.

The repository combines:

- exact horizontal hour-line trigonometry,
- deterministic solar declination and Equation-of-Time mathematics,
- a pure-JavaScript watertight binary STL generator,
- a parametric OpenSCAD companion model,
- latitude-indexed gnomon and tilt-cradle geometry with 20°–60° detents in 5° steps,
- an analemma figure-8 correction plaque,
- deterministic SVG dial and correction templates,
- an offline HTML5 Canvas solar-shadow studio, and
- a comprehensive `node:test` suite.

No npm dependency, CDN, runtime network service, build step, account, deployment, registration, or submission endpoint is required.

## Repository layout

```text
src/solar.js                       solar declination, EoT, hour angles, shadows
src/geometry.js                    manifold printable kit geometry and checks
src/stl.js                         binary STL encoder/parser/validator
src/svg.js                         deterministic SVG template generator
src/generate-stl.js                command-line artifact generator
openscad/sundial_analemma_lab.scad parametric OpenSCAD companion model
web/index.html                     offline interactive studio
web/js/                            canvas rendering, export, and application modules
web/css/style.css                  offline studio styling
test/                              deterministic node:test suites
INSTRUCTABLES_GUIDE.md             CAD-honest draft project documentation
```

## Mathematical model

Horizontal-dial hour lines use the exact relation

```text
tan(theta_H) = sin(phi) tan(15 degrees * H)
```

implemented in quadrant-safe form as

```text
theta_H = atan2(sin(phi) sin(15 degrees H), cos(15 degrees H))
```

where `phi` is observer latitude and `H` is hours from apparent solar noon.

Solar declination and Equation of Time use deterministic NOAA Fourier solar-series expressions evaluated at day-of-year and solar hour. The EoT implementation exposes annual-frequency eccentricity terms, semiannual obliquity terms, their small constant offset, and their exact sum. Integer-day extrema are approximately:

- **−14.26 minutes** near day 45 (February), and
- **+16.38 minutes** near day 305 (November).

The shadow calculation intersects the ray from a vertical pin tip with the dial plane using a unit solar vector in an east/north/up horizon frame.

## Design rules

The generator validates the following digital CAD constraints before writing artifacts:

- moving-part clearance: **at least 0.35 mm**,
- structural wall minimum: **at least 2.4 mm**,
- latitude indexing: **20° through 60° in 5° detents**,
- each mesh: finite coordinates, no degenerate triangles, closed manifold edges, positive signed volume,
- each component bed footprint: **within 180 × 180 mm**,
- deterministic packed kit footprint: **within 180 × 180 mm**.

The current default packed arrangement measures 175 × 156 mm in plan.

## Run tests

A current Node.js runtime is sufficient; there are no dependencies to install.

```sh
node --test
```

or equivalently:

```sh
npm test
```

## Generate STL and SVG artifacts

```sh
node src/generate-stl.js --latitude 45 --out dist
```

Useful options:

```text
--latitude 45        observer/dial latitude in degrees
--clearance 0.35     moving-part clearance, minimum enforced at 0.35 mm
--wall 2.4           structural wall minimum, minimum enforced at 2.4 mm
--grid-step 0.8      heightfield sampling pitch
--out dist           output directory
```

The generator writes separate binary STL components, a packed print-bed STL arrangement, deterministic SVG templates, and `manifest.json` containing mesh and design-rule validation results. It exits nonzero if validation fails.

## Offline browser studio

Open `web/index.html` directly in a modern browser. It uses classic local scripts and works without a server. The studio can:

- tune observer latitude,
- animate shadows over the year,
- inspect apparent solar hour, declination, altitude, azimuth, and shadow tip,
- plot the figure-8 analemma,
- plot the Equation-of-Time curve,
- export parametric binary STL parts or a packed kit, and
- export deterministic SVG dial/analemma templates.

## OpenSCAD companion

Open `openscad/sundial_analemma_lab.scad` in OpenSCAD. The `part` parameter selects:

- `all` — non-overlapping print-bed layout,
- `plate` — calibrated horizontal dial plate,
- `gnomon` — latitude-profiled triangular blade,
- `cradle` — indexed cradle components,
- `plaque` — analemma/EoT correction plaque.

The OpenSCAD model implements the same hour-line and analemma equations independently in `.scad` form.

## Honesty and local-use boundary

This is a computational CAD and mathematics project. The documentation does not claim that any example has been physically printed, photographed, installed, or field-tested. Nothing in this repository pushes, deploys, registers, submits, or publishes the project.

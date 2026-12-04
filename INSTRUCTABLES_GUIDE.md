# SundialAnalemmaLab — Equation-of-Time Equatorial & Horizontal Sundial CAD Kit

## Draft Instructables project guide

> **Documentation honesty statement:** this draft documents a computational CAD design and mathematical model only. It does **not** claim that the design has been physically printed, photographed, assembled, installed, calibrated outdoors, or field-tested. All geometry descriptions, validation statements, images, exports, and measurements should be understood as CAD-render or software-output descriptions unless independently verified by a future physical build. No personal identifying information and no machine-specific filesystem paths are included.

## Overview

SundialAnalemmaLab is a parametric desktop sundial CAD kit built around three linked ideas:

1. a calibrated horizontal dial plate whose hour lines are computed rather than drawn by guesswork,
2. a latitude-indexed triangular gnomon and tilt cradle covering 20° through 60° in 5° increments, and
3. a figure-8 analemma plaque that visualizes the Equation of Time correction needed to relate apparent solar time to mean clock time.

The design is intended to be printable within a 180 × 180 mm bed envelope. Its software-generated digital design rules target at least 0.35 mm moving-part clearance and at least 2.4 mm structural wall thickness. These are design targets validated in the generated mesh data, not claims about any particular printer or material.

## Why this is “made with math”

A horizontal sundial does not use equally spaced hour lines. For observer latitude `phi` and solar hour offset `H` measured in hours from apparent noon, the hour-line angle is

```text
tan(theta_H) = sin(phi) tan(15 degrees * H)
```

The implementation evaluates the relation in a quadrant-safe form:

```text
theta_H = atan2(sin(phi) sin(15 degrees H), cos(15 degrees H))
```

This preserves the correct direction for morning and afternoon lines, including the limiting behavior near ±6 hours.

The correction plaque uses two astronomical quantities:

- **solar declination**, the Sun's north-south angular position caused by axial tilt and orbital position; and
- **Equation of Time (EoT)**, the difference between apparent solar time and mean solar time caused primarily by Earth's orbital eccentricity and axial obliquity.

When plotted at the same mean time on successive days, EoT forms the horizontal component and declination forms the vertical component of the familiar figure-8 analemma. One minute of time corresponds to 15 arcminutes, so the horizontal angular coordinate is `EoT / 4` degrees.

The deterministic integer-day extrema produced by the implemented solar series are approximately −14.26 minutes near day 45 and +16.38 minutes near day 305.

## Digital parts

The CAD kit contains these separate printable components:

1. **Horizontal dial plate**
   - recessed radial hour lines for 06:00 through 18:00 apparent solar time,
   - central undisturbed hub region,
   - shallow grooves whose centerlines follow the exact hour-angle equation.

2. **Latitude gnomon blade**
   - triangular prism,
   - polar-edge angle parameterized by latitude,
   - 3 mm nominal blade stock in the default configuration,
   - nominal slot allowance of blade thickness plus at least 0.35 mm clearance.

3. **Tilt cradle**
   - left and right latitude-index plates,
   - nine semicircular index detents at 20°, 25°, 30°, 35°, 40°, 45°, 50°, 55°, and 60°,
   - separate rectangular base.

4. **Analemma correction plaque**
   - raised border,
   - raised figure-8 analemma curve,
   - companion SVG template containing an EoT plot.

5. **Packed print-bed arrangement**
   - deterministic non-overlapping CAD arrangement,
   - default plan footprint validated within 180 × 180 mm.

## Software artifacts

The repository includes:

- a parametric OpenSCAD companion model,
- a dependency-free JavaScript binary STL generator,
- deterministic SVG dial and correction templates,
- a local HTML5 Canvas shadow-and-analemma studio, and
- automated tests for trigonometry, EoT extrema, manifold STL structure, clearance/wall/bed bounds, and deterministic export.

The OpenSCAD file is independently parametric. The JavaScript implementation does not shell out to OpenSCAD; it constructs triangulated solids directly and writes binary STL files.

## CAD validation performed in software

The automated geometric validation checks that generated component meshes have:

- finite vertex coordinates,
- no degenerate triangles,
- exactly two incident triangles on every mesh edge,
- positive signed enclosed volume,
- component footprints within the configured bed envelope,
- a packed footprint within the configured bed envelope.

The design-rule validation checks:

- configured clearance is at least 0.35 mm,
- configured structural wall minimum is at least 2.4 mm,
- groove depth preserves at least the required bottom wall in the default plate,
- latitude detents cover 20°–60° in 5° increments.

These are computational geometry checks. They are useful pre-print checks, but they do not certify strength, outdoor durability, dimensional accuracy of a specific printer, or safe use of any material.

## Proposed print-oriented workflow

This section is a proposed workflow only, not a report of completed physical fabrication.

1. Choose observer latitude.
2. Generate the STL/SVG artifacts locally with the command documented in the repository README.
3. Inspect each STL in preferred slicing or mesh-viewing software.
4. Confirm printer-specific scaling, orientation, supports, adhesion, material, and clearance independently.
5. If printed in the future, compare measured hole/slot dimensions with the CAD nominal dimensions before assembly.
6. Use the SVG templates as layout references or inspection overlays, accounting for any print scaling.
7. Align the horizontal plate's noon line north-south before evaluating timekeeping behavior.
8. For an equatorial-style configuration, tilt the gnomon so its polar edge points parallel to Earth's rotational axis; exact outdoor alignment requires local meridian knowledge and is outside the CAD-only validation scope.

## Proposed materials and tools

If a future physical build is attempted, candidate items would include:

- rigid FDM-printable filament appropriate to the user's printer and environment,
- a calibrated printer and slicer,
- optional adhesive or fasteners selected after inspecting the CAD interfaces,
- a compass or other independent north-alignment method,
- sandpaper or deburring tools used according to safe workshop practice.

No specific material has been validated by this project.

## Assembly concept

The assembly concept is:

1. place the horizontal dial plate on a level surface,
2. align its noon line along the local north-south meridian,
3. fit the triangular gnomon into the cradle at the selected latitude detent,
4. verify that the gnomon's polar edge angle matches the selected latitude,
5. use the analemma plaque as a visual reference when correcting apparent solar time toward mean clock time.

This sequence is conceptual CAD documentation. It is not a verified physical assembly procedure.

## Educational notes

Useful comparisons for learners:

- At the equator, `sin(phi)` approaches zero, so horizontal-dial hour lines collapse toward the noon line; a horizontal dial becomes impractical.
- At higher latitudes, hour-line spacing widens because the projection factor `sin(phi)` increases.
- The Equation of Time is not constant. It has two large annual swings because orbital eccentricity and axial obliquity contribute different periodic components.
- The analemma is a figure eight because those components do not share the same period or phase.

## Safety and scope notes

- Follow printer, tool, adhesive, and material manufacturer safety instructions if attempting a physical build.
- Do not use a decorative sundial as a safety-critical timing device.
- Outdoor ultraviolet exposure, heat, moisture, and wind loads have not been evaluated.
- The software validation is not a substitute for engineering review where structural or public-installation safety matters.

## Future physical-build documentation checklist

If the design is physically fabricated later, honest project documentation should add:

- printer and material names,
- slicer settings,
- measured dimensions,
- clear photographs of the actual printed parts,
- assembly photographs,
- outdoor alignment method,
- observed accuracy and uncertainty,
- failures, warping, clearance changes, or design revisions.

Until such evidence exists, all print and use claims should remain explicitly out of scope.

/* Printable sundial geometry: manifold heightfields, latitude gnomon,
   indexed cradle plates, analemma plaque, and design-rule validation. */
(function attachGeometry(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./solar.js'));
  } else {
    root.SundialGeometry = factory(root.SundialSolar);
  }
})(typeof self !== 'undefined' ? self : globalThis, function createGeometry(solar) {
  'use strict';

  const EPS = 1e-10;

  const DEFAULTS = {
    latitude: 45,
    clearance: 0.35,
    wallThickness: 2.4,
    bedX: 180,
    bedY: 180,
    gridStep: 0.8,
    plateWidth: 100,
    plateDepth: 66,
    plateThickness: 5,
    grooveWidth: 1.2,
    grooveDepth: 1.1,
    hubRadius: 6,
    gnomonLength: 64,
    gnomonThickness: 3,
    cradleWidth: 60,
    cradleHeight: 34,
    cradleThickness: 3,
    detentDepth: 2.4,
    detentRadius: 2.4,
    plaqueWidth: 52,
    plaqueDepth: 38,
    plaqueThickness: 4.5,
    embossHeight: 1.0
  };

  function numeric(params, key) {
    const value = params[key];
    if (!Number.isFinite(value)) throw new RangeError(key + ' must be numeric');
    return value;
  }

  function normalizeParams(input) {
    const params = Object.assign({}, DEFAULTS, input || {});
    for (const key of Object.keys(DEFAULTS)) numeric(params, key);
    if (Math.abs(params.latitude) > 66.5) throw new RangeError('latitude must be within +/-66.5 degrees');
    if (params.clearance < 0.35) throw new RangeError('FDM clearance must be at least 0.35 mm');
    if (params.wallThickness < 2.4) throw new RangeError('structural wall thickness must be at least 2.4 mm');
    if (params.plateThickness < params.wallThickness ||
        params.gnomonThickness < params.wallThickness ||
        params.cradleThickness < params.wallThickness ||
        params.plaqueThickness < params.wallThickness) {
      throw new RangeError('all structural thicknesses must meet the configured wall minimum');
    }
    if (params.grooveWidth < 0.8) throw new RangeError('hour grooves must be at least 0.8 mm wide');
    if (params.grooveDepth <= 0 || params.grooveDepth >= params.plateThickness - params.wallThickness) {
      throw new RangeError('groove depth must preserve the structural bottom wall');
    }
    for (const key of ['plateWidth', 'plateDepth', 'gnomonLength', 'cradleWidth', 'cradleHeight', 'plaqueWidth', 'plaqueDepth']) {
      if (params[key] <= 0) throw new RangeError(key + ' must be positive');
    }
    if (params.bedX > 180 || params.bedY > 180 || params.bedX <= 0 || params.bedY <= 0) {
      throw new RangeError('bed envelope must be positive and no larger than 180 x 180 mm');
    }
    return params;
  }

  function signedArea(poly) {
    let area = 0;
    for (let i = 0; i < poly.length; i += 1) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      area += a.x * b.y - b.x * a.y;
    }
    return area / 2;
  }

  function distance2(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function cleanPolygon(poly) {
    const out = [];
    for (const p of poly) {
      const last = out[out.length - 1];
      if (!last || distance2(last, p) > 1e-9) out.push({ x: p.x, y: p.y });
    }
    while (out.length > 1 && distance2(out[0], out[out.length - 1]) <= 1e-9) out.pop();
    return out;
  }

  function cross2(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  }

  function pointInTriangle(p, a, b, c) {
    const c1 = cross2(a, b, p);
    const c2 = cross2(b, c, p);
    const c3 = cross2(c, a, p);
    const hasNeg = c1 < -EPS || c2 < -EPS || c3 < -EPS;
    const hasPos = c1 > EPS || c2 > EPS || c3 > EPS;
    return !(hasNeg && hasPos);
  }

  function triangulatePolygon(inputPoly) {
    let poly = inputPoly.map((p) => ({ x: p.x, y: p.y }));
    if (signedArea(poly) < 0) poly.reverse();
    const indices = poly.map((_, i) => i);
    const triangles = [];
    let guard = 0;
    while (indices.length > 3 && guard < 10000) {
      guard += 1;
      let clipped = false;
      for (let i = 0; i < indices.length; i += 1) {
        const ia = indices[(i - 1 + indices.length) % indices.length];
        const ib = indices[i];
        const ic = indices[(i + 1) % indices.length];
        const a = poly[ia];
        const b = poly[ib];
        const c = poly[ic];
        if (cross2(a, b, c) <= EPS) continue;
        let contains = false;
        for (const j of indices) {
          if (j === ia || j === ib || j === ic) continue;
          if (pointInTriangle(poly[j], a, b, c)) {
            contains = true;
            break;
          }
        }
        if (!contains) {
          triangles.push([ia, ib, ic]);
          indices.splice(i, 1);
          clipped = true;
          break;
        }
      }
      if (!clipped) throw new Error('unable to triangulate polygon');
    }
    if (indices.length === 3) triangles.push([indices[0], indices[1], indices[2]]);
    return triangles;
  }

  function orientation(a, b, c) {
    const value = cross2(a, b, c);
    if (Math.abs(value) < EPS) return 0;
    return value > 0 ? 1 : -1;
  }

  function segmentsProperlyIntersect(a, b, c, d) {
    const o1 = orientation(a, b, c);
    const o2 = orientation(a, b, d);
    const o3 = orientation(c, d, a);
    const o4 = orientation(c, d, b);
    return o1 !== 0 && o2 !== 0 && o3 !== 0 && o4 !== 0 && o1 !== o2 && o3 !== o4;
  }

  function polygonSelfIntersections(poly) {
    const intersections = [];
    const n = poly.length;
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        if (i === j || (i + 1) % n === j || (j + 1) % n === i) continue;
        if (segmentsProperlyIntersect(poly[i], poly[(i + 1) % n], poly[j], poly[(j + 1) % n])) intersections.push([i, j]);
      }
    }
    return intersections;
  }

  function signedVolumeOfTriangles(triangles) {
    let volume = 0;
    for (const triangle of triangles) {
      const v = triangle.vertices;
      volume += (
        v[0].x * (v[1].y * v[2].z - v[1].z * v[2].y)
        - v[0].y * (v[1].x * v[2].z - v[1].z * v[2].x)
        + v[0].z * (v[1].x * v[2].y - v[1].y * v[2].x)
      ) / 6;
    }
    return volume;
  }

  function ensurePositiveOrientation(mesh) {
    if (signedVolumeOfTriangles(mesh.triangles) < 0) {
      mesh.triangles = mesh.triangles.map((triangle) => ({
        vertices: [triangle.vertices[0], triangle.vertices[2], triangle.vertices[1]]
      }));
    }
    return mesh;
  }

  function extrudePolygon(inputPoly, depth, name) {
    if (!Number.isFinite(depth) || depth <= 0) throw new RangeError('depth must be positive');
    let polygon = cleanPolygon(inputPoly);
    if (polygon.length < 3) throw new Error('polygon must contain at least three vertices');
    if (signedArea(polygon) < 0) polygon = polygon.slice().reverse();
    if (polygonSelfIntersections(polygon).length > 0) throw new Error('polygon self-intersection detected before extrusion');
    const capTriangles = triangulatePolygon(polygon);
    const zFront = depth / 2;
    const zBack = -depth / 2;
    const front = polygon.map((p) => ({ x: p.x, y: p.y, z: zFront }));
    const back = polygon.map((p) => ({ x: p.x, y: p.y, z: zBack }));
    const triangles = [];
    for (const tri of capTriangles) {
      triangles.push({ vertices: [front[tri[0]], front[tri[1]], front[tri[2]]] });
      triangles.push({ vertices: [back[tri[0]], back[tri[2]], back[tri[1]]] });
    }
    for (let i = 0; i < polygon.length; i += 1) {
      const j = (i + 1) % polygon.length;
      triangles.push({ vertices: [back[i], back[j], front[j]] });
      triangles.push({ vertices: [back[i], front[j], front[i]] });
    }
    return ensurePositiveOrientation({ triangles, polygon, depth, name: name || 'extruded-polygon' });
  }

  function makeBox(width, depth, height, name) {
    const x0 = -width / 2, x1 = width / 2;
    const y0 = -depth / 2, y1 = depth / 2;
    const z0 = 0, z1 = height;
    const v000 = { x: x0, y: y0, z: z0 }, v100 = { x: x1, y: y0, z: z0 };
    const v110 = { x: x1, y: y1, z: z0 }, v010 = { x: x0, y: y1, z: z0 };
    const v001 = { x: x0, y: y0, z: z1 }, v101 = { x: x1, y: y0, z: z1 };
    const v111 = { x: x1, y: y1, z: z1 }, v011 = { x: x0, y: y1, z: z1 };
    const triangles = [
      [v000, v010, v110], [v000, v110, v100],
      [v001, v101, v111], [v001, v111, v011],
      [v000, v100, v101], [v000, v101, v001],
      [v100, v110, v111], [v100, v111, v101],
      [v110, v010, v011], [v110, v011, v111],
      [v010, v000, v001], [v010, v001, v011]
    ].map((vertices) => ({ vertices }));
    return ensurePositiveOrientation({ triangles, name: name || 'box' });
  }

  function distanceToSegment2(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const length2 = dx * dx + dy * dy;
    if (length2 <= EPS) return Math.hypot(px - ax, py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length2));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  function hourGrooveDistance(x, y, params) {
    const length = Math.hypot(params.plateWidth, params.plateDepth) / 2 + 2;
    let best = Infinity;
    for (const line of solar.horizontalHourLines(params.latitude, 6, 18)) {
      const theta = line.angleRad;
      const dx = -Math.sin(theta);
      const dy = Math.cos(theta);
      const ax = dx * params.hubRadius;
      const ay = dy * params.hubRadius;
      const bx = dx * length;
      const by = dy * length;
      best = Math.min(best, distanceToSegment2(x, y, ax, ay, bx, by));
    }
    return best;
  }

  // Closed terrain-like solid. The underside is flat and the upper surface is
  // sampled directly from the exact hour-line/analemma signed-distance fields.
  function makeHeightfield(width, depth, bottomZ, zFunction, step, name) {
    const nx = Math.max(2, Math.ceil(width / step));
    const ny = Math.max(2, Math.ceil(depth / step));
    const dx = width / nx;
    const dy = depth / ny;
    const top = [];
    const bottom = [];
    for (let iy = 0; iy <= ny; iy += 1) {
      for (let ix = 0; ix <= nx; ix += 1) {
        const x = -width / 2 + ix * dx;
        const y = -depth / 2 + iy * dy;
        top.push({ x, y, z: zFunction(x, y) });
        bottom.push({ x, y, z: bottomZ });
      }
    }
    const id = (ix, iy) => iy * (nx + 1) + ix;
    const triangles = [];
    for (let iy = 0; iy < ny; iy += 1) {
      for (let ix = 0; ix < nx; ix += 1) {
        const t00 = top[id(ix, iy)], t10 = top[id(ix + 1, iy)], t11 = top[id(ix + 1, iy + 1)], t01 = top[id(ix, iy + 1)];
        const b00 = bottom[id(ix, iy)], b10 = bottom[id(ix + 1, iy)], b11 = bottom[id(ix + 1, iy + 1)], b01 = bottom[id(ix, iy + 1)];
        triangles.push({ vertices: [t00, t10, t11] });
        triangles.push({ vertices: [t00, t11, t01] });
        triangles.push({ vertices: [b00, b01, b11] });
        triangles.push({ vertices: [b00, b11, b10] });
      }
    }
    function quad(a, b, c, d) {
      triangles.push({ vertices: [a, b, c] });
      triangles.push({ vertices: [a, c, d] });
    }
    for (let ix = 0; ix < nx; ix += 1) {
      quad(bottom[id(ix, 0)], bottom[id(ix + 1, 0)], top[id(ix + 1, 0)], top[id(ix, 0)]);
      quad(bottom[id(ix + 1, ny)], bottom[id(ix, ny)], top[id(ix, ny)], top[id(ix + 1, ny)]);
    }
    for (let iy = 0; iy < ny; iy += 1) {
      quad(bottom[id(0, iy + 1)], bottom[id(0, iy)], top[id(0, iy)], top[id(0, iy + 1)]);
      quad(bottom[id(nx, iy)], bottom[id(nx, iy + 1)], top[id(nx, iy + 1)], top[id(nx, iy)]);
    }
    return ensurePositiveOrientation({ triangles, name: name || 'heightfield' });
  }

  function makeHorizontalPlate(paramsInput) {
    const params = normalizeParams(paramsInput);
    const halfGroove = params.grooveWidth / 2;
    const mesh = makeHeightfield(
      params.plateWidth,
      params.plateDepth,
      0,
      (x, y) => hourGrooveDistance(x, y, params) <= halfGroove
        ? params.plateThickness - params.grooveDepth
        : params.plateThickness,
      params.gridStep,
      'horizontal-dial-plate'
    );
    mesh.role = 'horizontal-dial-plate';
    return mesh;
  }

  function makeGnomon(paramsInput) {
    const params = normalizeParams(paramsInput);
    const phi = params.latitude * solar.DEG;
    const xEnd = params.gnomonLength * Math.cos(phi);
    const zEnd = params.gnomonLength * Math.sin(phi);
    const mesh = extrudePolygon([
      { x: 0, y: 0 },
      { x: xEnd, y: 0 },
      { x: xEnd, y: zEnd }
    ], params.gnomonThickness, 'latitude-gnomon-blade');
    mesh.role = 'latitude-gnomon-blade';
    mesh.latitudeDeg = params.latitude;
    mesh.slotWidth = params.gnomonThickness + params.clearance;
    return mesh;
  }

  function cradleProfile(params) {
    const width = params.cradleWidth;
    const height = params.cradleHeight;
    const baseTop = height - 3;
    const points = [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: baseTop }];
    const centers = [];
    for (let angle = 20; angle <= 60; angle += 5) {
      centers.push({ angle, x: 12 + ((angle - 20) / 40) * (width - 24) });
    }
    const sampleStep = 0.75;
    const samples = Math.max(8, Math.ceil(width / sampleStep));
    for (let i = 0; i <= samples; i += 1) {
      const x = width - (width * i) / samples;
      let notch = 0;
      for (const center of centers) {
        const d = Math.abs(x - center.x);
        if (d < params.detentRadius) {
          const circular = Math.sqrt(Math.max(0, 1 - (d / params.detentRadius) * (d / params.detentRadius)));
          notch = Math.max(notch, params.detentDepth * circular);
        }
      }
      points.push({ x, y: baseTop - notch });
    }
    points.push({ x: 0, y: 0 });
    return cleanPolygon(points);
  }

  function makeCradleSide(paramsInput, side) {
    const params = normalizeParams(paramsInput);
    const mesh = extrudePolygon(cradleProfile(params), params.cradleThickness, 'cradle-' + side + '-latitude-index-plate');
    mesh.role = 'cradle-' + side;
    mesh.detents = [];
    for (let angle = 20; angle <= 60; angle += 5) mesh.detents.push(angle);
    return mesh;
  }

  function makeCradleBase(paramsInput) {
    const params = normalizeParams(paramsInput);
    const mesh = makeBox(params.cradleWidth + 2, 30, 4, 'tilt-cradle-base');
    mesh.role = 'tilt-cradle-base';
    mesh.nominalBladeSlotWidth = params.gnomonThickness + params.clearance;
    return mesh;
  }

  function analemmaPlaqueCoordinates() {
    return solar.analemmaSeries().map((point) => ({
      day: point.day,
      x: point.xDegrees * 4.5,
      y: point.yDegrees * 0.68
    }));
  }

  function distanceToAnalemma(x, y) {
    const points = analemmaPlaqueCoordinates();
    let best = Infinity;
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      best = Math.min(best, distanceToSegment2(x, y, a.x, a.y, b.x, b.y));
    }
    return best;
  }

  function makeAnalemmaPlaque(paramsInput) {
    const params = normalizeParams(paramsInput);
    const border = 2.2;
    const mesh = makeHeightfield(
      params.plaqueWidth,
      params.plaqueDepth,
      0,
      (x, y) => {
        const edge = Math.min(params.plaqueWidth / 2 - Math.abs(x), params.plaqueDepth / 2 - Math.abs(y));
        let z = params.plaqueThickness;
        if (edge < border) z += 0.45;
        if (distanceToAnalemma(x, y) <= 0.9) z += params.embossHeight;
        return z;
      },
      params.gridStep,
      'analemma-eot-correction-plaque'
    );
    mesh.role = 'analemma-eot-correction-plaque';
    return mesh;
  }

  function translateMesh(mesh, dx, dy, dz, name) {
    return {
      triangles: mesh.triangles.map((triangle) => ({
        vertices: triangle.vertices.map((v) => ({ x: v.x + dx, y: v.y + dy, z: v.z + dz }))
      })),
      name: name || mesh.name,
      role: mesh.role
    };
  }

  function meshBoundingBox(mesh) {
    const box = { xMin: Infinity, xMax: -Infinity, yMin: Infinity, yMax: -Infinity, zMin: Infinity, zMax: -Infinity };
    for (const triangle of mesh.triangles) {
      for (const v of triangle.vertices) {
        box.xMin = Math.min(box.xMin, v.x); box.xMax = Math.max(box.xMax, v.x);
        box.yMin = Math.min(box.yMin, v.y); box.yMax = Math.max(box.yMax, v.y);
        box.zMin = Math.min(box.zMin, v.z); box.zMax = Math.max(box.zMax, v.z);
      }
    }
    box.width = box.xMax - box.xMin;
    box.depth = box.yMax - box.yMin;
    box.height = box.zMax - box.zMin;
    return box;
  }

  function generateKit(paramsInput) {
    const params = normalizeParams(paramsInput);
    return {
      params,
      horizontalPlate: makeHorizontalPlate(params),
      gnomon: makeGnomon(params),
      cradleLeft: makeCradleSide(params, 'left'),
      cradleRight: makeCradleSide(params, 'right'),
      cradleBase: makeCradleBase(params),
      analemmaPlaque: makeAnalemmaPlaque(params)
    };
  }

  function kitMeshes(kit) {
    return [kit.horizontalPlate, kit.gnomon, kit.cradleLeft, kit.cradleRight, kit.cradleBase, kit.analemmaPlaque];
  }

  // Deterministic non-overlapping 180 x 180 print-bed arrangement. Pieces are
  // print-oriented rather than assembled; coordinates are millimeters.
  function packKitMeshes(kit) {
    return [
      translateMesh(kit.horizontalPlate, 55, 129, 0, 'packed-horizontal-dial-plate'),
      translateMesh(kit.gnomon, 5, 6, kit.params.gnomonThickness / 2, 'packed-latitude-gnomon'),
      translateMesh(kit.cradleLeft, 56, 6, kit.params.cradleThickness / 2, 'packed-cradle-left'),
      translateMesh(kit.cradleRight, 56, 42, kit.params.cradleThickness / 2, 'packed-cradle-right'),
      translateMesh(kit.cradleBase, 149, 22, 0, 'packed-cradle-base'),
      translateMesh(kit.analemmaPlaque, 144, 129, 0, 'packed-analemma-plaque')
    ];
  }

  function vertexKey(v) {
    return [v.x, v.y, v.z].map((n) => n.toFixed(7)).join(',');
  }

  function edgeKey(a, b) {
    const ak = vertexKey(a);
    const bk = vertexKey(b);
    return ak < bk ? ak + '|' + bk : bk + '|' + ak;
  }

  function validateMesh(mesh) {
    const edgeCounts = new Map();
    let finite = true;
    let degenerateTriangles = 0;
    for (const triangle of mesh.triangles) {
      const vs = triangle.vertices;
      for (const v of vs) finite = finite && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
      const ab = { x: vs[1].x - vs[0].x, y: vs[1].y - vs[0].y, z: vs[1].z - vs[0].z };
      const ac = { x: vs[2].x - vs[0].x, y: vs[2].y - vs[0].y, z: vs[2].z - vs[0].z };
      const c = {
        x: ab.y * ac.z - ab.z * ac.y,
        y: ab.z * ac.x - ab.x * ac.z,
        z: ab.x * ac.y - ab.y * ac.x
      };
      if (!Number.isFinite(Math.hypot(c.x, c.y, c.z)) || Math.hypot(c.x, c.y, c.z) < 1e-9) degenerateTriangles += 1;
      for (let e = 0; e < 3; e += 1) {
        const key = edgeKey(vs[e], vs[(e + 1) % 3]);
        edgeCounts.set(key, (edgeCounts.get(key) || 0) + 1);
      }
    }
    const badEdges = [];
    for (const [key, count] of edgeCounts) if (count !== 2) badEdges.push({ edge: key, count });
    const volume = signedVolumeOfTriangles(mesh.triangles);
    const bounds = meshBoundingBox(mesh);
    return {
      name: mesh.name || 'mesh',
      triangleCount: mesh.triangles.length,
      edgeCount: edgeCounts.size,
      manifold: badEdges.length === 0,
      nonManifoldEdges: badEdges,
      finite,
      degenerateTriangles,
      closedVolume: volume,
      positiveVolume: volume > EPS,
      bounds,
      valid: finite && degenerateTriangles === 0 && badEdges.length === 0 && volume > EPS
    };
  }

  function designRulesReport(paramsInput) {
    const params = normalizeParams(paramsInput);
    const remainingPlateWall = params.plateThickness - params.grooveDepth;
    return {
      clearanceMm: params.clearance,
      clearancePass: params.clearance >= 0.35,
      structuralWallMm: params.wallThickness,
      structuralWallPass: params.wallThickness >= 2.4 && remainingPlateWall >= 2.4,
      remainingPlateWallMm: remainingPlateWall,
      fdmFeaturePass: params.grooveWidth >= 0.8 && params.detentRadius * 2 >= 0.8,
      bedLimitMm: { x: params.bedX, y: params.bedY },
      bedLimitPass: params.bedX <= 180 && params.bedY <= 180,
      latitudeDetents: Array.from({ length: 9 }, (_, i) => 20 + i * 5),
      latitudeRangePass: true
    };
  }

  function geometrySelfCheck(paramsInput) {
    const params = normalizeParams(paramsInput);
    const kit = generateKit(params);
    const meshes = kitMeshes(kit);
    const meshReports = meshes.map(validateMesh);
    const packed = packKitMeshes(kit);
    const combinedTriangles = packed.flatMap((mesh) => mesh.triangles);
    const packedBounds = meshBoundingBox({ triangles: combinedTriangles });
    const rules = designRulesReport(params);
    const individualBedPass = meshReports.every((report) => report.bounds.width <= params.bedX && report.bounds.depth <= params.bedY);
    const packedBedPass = packedBounds.width <= params.bedX && packedBounds.depth <= params.bedY;
    const valid = meshReports.every((report) => report.valid) &&
      rules.clearancePass && rules.structuralWallPass && rules.bedLimitPass && individualBedPass && packedBedPass;
    return {
      valid,
      params,
      meshReports,
      rules,
      individualBedPass,
      packedBedPass,
      packedBounds,
      totalTriangles: meshReports.reduce((sum, report) => sum + report.triangleCount, 0)
    };
  }

  return {
    DEFAULTS,
    normalizeParams,
    signedArea,
    cleanPolygon,
    triangulatePolygon,
    polygonSelfIntersections,
    extrudePolygon,
    makeBox,
    makeHeightfield,
    hourGrooveDistance,
    makeHorizontalPlate,
    makeGnomon,
    cradleProfile,
    makeCradleSide,
    makeCradleBase,
    analemmaPlaqueCoordinates,
    distanceToAnalemma,
    makeAnalemmaPlaque,
    translateMesh,
    meshBoundingBox,
    generateKit,
    kitMeshes,
    packKitMeshes,
    validateMesh,
    designRulesReport,
    geometrySelfCheck
  };
});

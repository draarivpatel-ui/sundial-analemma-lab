'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const solar = require('../src/solar.js');
const geometry = require('../src/geometry.js');

const TEST_PARAMS = { gridStep: 2 };

function closeTo(actual, expected, tolerance, message) {
  assert.ok(Math.abs(actual - expected) <= tolerance, message || ('expected ' + actual + ' to be within ' + tolerance + ' of ' + expected));
}

test('default design rules enforce FDM clearance, structural walls, detents, and bed bound', () => {
  const rules = geometry.designRulesReport(TEST_PARAMS);
  assert.equal(rules.clearanceMm, 0.35);
  assert.equal(rules.clearancePass, true);
  assert.equal(rules.structuralWallMm, 2.4);
  assert.equal(rules.structuralWallPass, true);
  assert.ok(rules.remainingPlateWallMm >= 2.4);
  assert.deepEqual(rules.latitudeDetents, [20, 25, 30, 35, 40, 45, 50, 55, 60]);
  assert.equal(rules.bedLimitPass, true);
  assert.equal(rules.bedLimitMm.x, 180);
  assert.equal(rules.bedLimitMm.y, 180);
});

test('all generated kit meshes are finite, watertight, nondegenerate, and positive-volume', () => {
  const kit = geometry.generateKit(TEST_PARAMS);
  const meshes = geometry.kitMeshes(kit);
  assert.equal(meshes.length, 6);
  for (const mesh of meshes) {
    const report = geometry.validateMesh(mesh);
    assert.equal(report.valid, true, mesh.name + ': ' + JSON.stringify(report.nonManifoldEdges.slice(0, 2)));
    assert.equal(report.manifold, true, mesh.name);
    assert.equal(report.finite, true, mesh.name);
    assert.equal(report.degenerateTriangles, 0, mesh.name);
    assert.equal(report.positiveVolume, true, mesh.name);
    assert.ok(report.closedVolume > 0, mesh.name);
    assert.equal(report.bounds.zMin, 0, mesh.name);
    assert.ok(report.triangleCount >= 8, mesh.name);
  }
});

test('individual pieces and deterministic packed arrangement fit within 180 x 180 mm', () => {
  const check = geometry.geometrySelfCheck(TEST_PARAMS);
  assert.equal(check.valid, true);
  assert.equal(check.individualBedPass, true);
  assert.equal(check.packedBedPass, true);
  assert.ok(check.packedBounds.width <= 180);
  assert.ok(check.packedBounds.depth <= 180);
  assert.ok(check.packedBounds.xMin >= 0);
  assert.ok(check.packedBounds.yMin >= 0);
  assert.ok(check.packedBounds.xMax <= 180);
  assert.ok(check.packedBounds.yMax <= 180);
});

test('horizontal plate groove field follows exact hour-line direction', () => {
  const params = geometry.normalizeParams(Object.assign({}, TEST_PARAMS, { latitude: 45 }));
  const theta = solar.hourLineAngleRad(45, 1);
  for (const radius of [8, 18, 28]) {
    const x = -Math.sin(theta) * radius;
    const y = Math.cos(theta) * radius;
    assert.ok(geometry.hourGrooveDistance(x, y, params) < 1e-9);
  }
  const noonDistance = geometry.hourGrooveDistance(0, 20, params);
  assert.ok(noonDistance < 1e-9);
  const away = geometry.hourGrooveDistance(0, -30, params);
  assert.ok(away > params.grooveWidth / 2);
});

test('gnomon polar edge angle matches selected latitude', () => {
  for (const latitude of [20, 35, 45, 60]) {
    const mesh = geometry.makeGnomon(Object.assign({}, TEST_PARAMS, { latitude }));
    const bounds = geometry.meshBoundingBox(mesh);
    closeTo(bounds.depth / bounds.width, Math.tan(latitude * solar.DEG), 1e-10);
    closeTo(mesh.slotWidth, 3.35, 1e-12);
    assert.deepEqual(geometry.validateMesh(mesh).valid, true);
  }
});

test('cradle exposes exactly nine five-degree latitude detents and printable stock', () => {
  const left = geometry.makeCradleSide(TEST_PARAMS, 'left');
  const right = geometry.makeCradleSide(TEST_PARAMS, 'right');
  assert.deepEqual(left.detents, [20, 25, 30, 35, 40, 45, 50, 55, 60]);
  assert.deepEqual(right.detents, left.detents);
  const bounds = geometry.meshBoundingBox(left);
  assert.ok(bounds.width <= 60.1);
  assert.ok(bounds.depth <= 31.1);
  assert.ok(bounds.height >= 2.4);
});

test('analemma plaque contains a closed figure-eight coordinate sequence within its face', () => {
  const coords = geometry.analemmaPlaqueCoordinates();
  assert.equal(coords.length, 365);
  const params = geometry.normalizeParams(TEST_PARAMS);
  for (const p of coords) {
    assert.ok(Math.abs(p.x) < params.plaqueWidth / 2 - 2);
    assert.ok(Math.abs(p.y) < params.plaqueDepth / 2 - 2);
  }
  assert.ok(geometry.distanceToAnalemma(coords[100].x, coords[100].y) < 1e-9);
  const mesh = geometry.makeAnalemmaPlaque(TEST_PARAMS);
  assert.equal(geometry.validateMesh(mesh).valid, true);
});

test('unsafe or oversized parameters are rejected deterministically', () => {
  assert.throws(() => geometry.normalizeParams({ clearance: 0.34 }), /0\.35/);
  assert.throws(() => geometry.normalizeParams({ wallThickness: 2.3 }), /2\.4/);
  assert.throws(() => geometry.normalizeParams({ bedX: 181 }), /180 x 180/);
  assert.throws(() => geometry.normalizeParams({ plateThickness: 2.0 }), /structural thickness/);
  assert.throws(() => geometry.normalizeParams({ latitude: 70 }), /latitude/);
});

test('mesh validation detects an open non-manifold triangle soup', () => {
  const open = { triangles: [{ vertices: [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }] }] };
  const report = geometry.validateMesh(open);
  assert.equal(report.manifold, false);
  assert.equal(report.valid, false);
  assert.ok(report.nonManifoldEdges.length > 0);
});

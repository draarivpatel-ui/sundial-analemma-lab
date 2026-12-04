'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const geometry = require('../src/geometry.js');
const stl = require('../src/stl.js');

const TEST_PARAMS = { gridStep: 2 };

test('binary STL round-trips exact byte length, count, coordinates, and winding normals', () => {
  const mesh = geometry.makeBox(20, 15, 5, 'test-box');
  const buffer = stl.encodeBinarySTL(mesh.triangles, 'test-box');
  assert.equal(buffer.byteLength, 84 + mesh.triangles.length * 50);
  const parsed = stl.parseBinarySTL(buffer);
  assert.equal(parsed.triangleCount, mesh.triangles.length);
  assert.equal(parsed.byteLength, buffer.byteLength);
  const validation = stl.validateBinarySTL(buffer);
  assert.equal(validation.valid, true);
  assert.equal(validation.unitNormals, true);
  assert.equal(validation.normalsMatchWinding, true);
  assert.equal(validation.nonDegenerate, true);
  for (let i = 0; i < parsed.triangles.length; i += 1) {
    assert.equal(parsed.triangles[i].attributeByteCount, 0);
    for (let j = 0; j < 3; j += 1) {
      assert.ok(Math.abs(parsed.triangles[i].vertices[j].x - mesh.triangles[i].vertices[j].x) < 1e-6);
      assert.ok(Math.abs(parsed.triangles[i].vertices[j].y - mesh.triangles[i].vertices[j].y) < 1e-6);
      assert.ok(Math.abs(parsed.triangles[i].vertices[j].z - mesh.triangles[i].vertices[j].z) < 1e-6);
    }
  }
});

test('binary STL encoding is deterministic byte-for-byte', () => {
  const mesh = geometry.makeGnomon(TEST_PARAMS);
  const a = Buffer.from(stl.encodeBinarySTL(mesh.triangles, 'deterministic'));
  const b = Buffer.from(stl.encodeBinarySTL(mesh.triangles, 'deterministic'));
  assert.equal(a.equals(b), true);
});

test('every generated kit component produces valid watertight binary STL data', () => {
  const kit = geometry.generateKit(TEST_PARAMS);
  for (const mesh of geometry.kitMeshes(kit)) {
    const buffer = stl.encodeBinarySTL(mesh.triangles, mesh.name);
    const validation = stl.validateBinarySTL(buffer);
    assert.equal(validation.valid, true, mesh.name);
    const meshReport = geometry.validateMesh(mesh);
    assert.equal(meshReport.manifold, true, mesh.name);
    assert.equal(meshReport.positiveVolume, true, mesh.name);
  }
});

test('packed print-bed STL concatenation remains valid binary STL', () => {
  const kit = geometry.generateKit(TEST_PARAMS);
  const packedTriangles = geometry.packKitMeshes(kit).flatMap((mesh) => mesh.triangles);
  const buffer = stl.encodeBinarySTL(packedTriangles, 'packed-kit');
  const validation = stl.validateBinarySTL(buffer);
  assert.equal(validation.valid, true);
  assert.equal(validation.triangleCount, packedTriangles.length);
  const packedMeshReport = geometry.validateMesh({ triangles: packedTriangles, name: 'packed-kit' });
  assert.equal(packedMeshReport.valid, true);
  assert.equal(packedMeshReport.manifold, true);
  assert.ok(buffer.byteLength > 100000);
});

test('malformed STL lengths and empty meshes are rejected', () => {
  assert.throws(() => stl.encodeBinarySTL([], 'empty'), /at least one triangle/);
  assert.throws(() => stl.parseBinarySTL(new ArrayBuffer(83)), /shorter than 84/);
  const mesh = geometry.makeBox(10, 10, 10, 'truncate');
  const buffer = stl.encodeBinarySTL(mesh.triangles, 'truncate');
  assert.throws(() => stl.parseBinarySTL(buffer.slice(0, buffer.byteLength - 1)), /byte length mismatch/);
});

#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const geometry = require('./geometry.js');
const { encodeBinarySTL } = require('./stl.js');
const { horizontalDialSVG, analemmaSVG } = require('./svg.js');

function usage() {
  return [
    'Usage: node src/generate-stl.js [options]',
    '',
    'Options (dimensions are millimeters):',
    '  --latitude 45        observer/dial latitude in degrees (-66.5..66.5)',
    '  --clearance 0.35     moving-part clearance, minimum 0.35',
    '  --wall 2.4           structural wall minimum, minimum 2.4',
    '  --grid-step 0.8      heightfield sampling pitch',
    '  --out dist           output directory',
    '  --help               show this help'
  ].join('\n');
}

function parseArgs(argv) {
  const values = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') return { help: true };
    if (!arg.startsWith('--')) throw new Error('unexpected argument: ' + arg);
    const eq = arg.indexOf('=');
    const key = arg.slice(2, eq === -1 ? undefined : eq);
    const raw = eq === -1 ? argv[++i] : arg.slice(eq + 1);
    if (raw === undefined) throw new Error('missing value for ' + arg);
    values[key] = raw;
  }
  return values;
}

function numberOption(args, name, fallback) {
  if (args[name] === undefined) return fallback;
  const value = Number(args[name]);
  if (!Number.isFinite(value)) throw new Error('--' + name + ' must be numeric');
  return value;
}

function writeMesh(outDir, mesh, filename, manifest) {
  const stl = encodeBinarySTL(mesh.triangles, mesh.name || filename);
  fs.writeFileSync(path.join(outDir, filename), Buffer.from(stl));
  manifest.files.push({ file: filename, triangles: mesh.triangles.length, role: mesh.role || mesh.name || filename });
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage());
    return;
  }
  const params = {
    latitude: numberOption(args, 'latitude', geometry.DEFAULTS.latitude),
    clearance: numberOption(args, 'clearance', geometry.DEFAULTS.clearance),
    wallThickness: numberOption(args, 'wall', geometry.DEFAULTS.wallThickness),
    gridStep: numberOption(args, 'grid-step', geometry.DEFAULTS.gridStep)
  };
  const outDir = path.resolve(args.out || 'dist');
  const kit = geometry.generateKit(params);
  const check = geometry.geometrySelfCheck(params);
  fs.mkdirSync(outDir, { recursive: true });

  const manifest = {
    generator: 'SundialAnalemmaLab pure-Node binary STL generator',
    units: 'millimeters',
    params: check.params,
    files: [],
    checks: {
      valid: check.valid,
      totalTriangles: check.totalTriangles,
      designRules: check.rules,
      individualBedPass: check.individualBedPass,
      packedBedPass: check.packedBedPass,
      packedBounds: check.packedBounds,
      meshes: check.meshReports.map((report) => ({
        name: report.name,
        valid: report.valid,
        manifold: report.manifold,
        triangleCount: report.triangleCount,
        degenerateTriangles: report.degenerateTriangles,
        closedVolume: report.closedVolume,
        positiveVolume: report.positiveVolume,
        bounds: report.bounds
      }))
    }
  };

  writeMesh(outDir, kit.horizontalPlate, 'horizontal-dial-plate.stl', manifest);
  writeMesh(outDir, kit.gnomon, 'latitude-gnomon-blade.stl', manifest);
  writeMesh(outDir, kit.cradleLeft, 'cradle-left-index-plate.stl', manifest);
  writeMesh(outDir, kit.cradleRight, 'cradle-right-index-plate.stl', manifest);
  writeMesh(outDir, kit.cradleBase, 'tilt-cradle-base.stl', manifest);
  writeMesh(outDir, kit.analemmaPlaque, 'analemma-eot-plaque.stl', manifest);

  const packed = geometry.packKitMeshes(kit);
  const packedTriangles = packed.flatMap((mesh) => mesh.triangles);
  fs.writeFileSync(path.join(outDir, 'print-bed-kit-180mm.stl'), Buffer.from(encodeBinarySTL(packedTriangles, 'print-bed-kit-180mm')));
  manifest.files.push({ file: 'print-bed-kit-180mm.stl', triangles: packedTriangles.length, role: 'packed print bed arrangement' });

  fs.writeFileSync(path.join(outDir, 'horizontal-dial-template.svg'), horizontalDialSVG({ latitude: params.latitude, width: check.params.plateWidth, depth: check.params.plateDepth }), 'utf8');
  fs.writeFileSync(path.join(outDir, 'analemma-eot-template.svg'), analemmaSVG(), 'utf8');
  manifest.files.push({ file: 'horizontal-dial-template.svg', role: 'dial template' });
  manifest.files.push({ file: 'analemma-eot-template.svg', role: 'analemma correction template' });
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

  console.log('wrote ' + manifest.files.length + ' STL/SVG artifacts to ' + outDir);
  console.log('geometry self-check: ' + (check.valid ? 'PASS' : 'FAIL'));
  console.log('clearance: ' + check.rules.clearanceMm.toFixed(2) + ' mm; structural wall: ' + check.rules.structuralWallMm.toFixed(2) + ' mm');
  console.log('packed bed bounds: ' + check.packedBounds.width.toFixed(2) + ' x ' + check.packedBounds.depth.toFixed(2) + ' mm');
  console.log('triangles: ' + check.totalTriangles);
  if (!check.valid) process.exitCode = 2;
}

try {
  main();
} catch (error) {
  console.error('generation failed: ' + error.message);
  console.error(usage());
  process.exitCode = 1;
}

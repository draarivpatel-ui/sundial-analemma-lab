/* Browser download helpers for deterministic STL and SVG artifacts. */
(function attachExporter(root) {
  'use strict';

  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function meshForPart(kit, part) {
    const g = root.SundialGeometry;
    if (part === 'plate') return { name: 'horizontal-dial-plate', triangles: kit.horizontalPlate.triangles };
    if (part === 'gnomon') return { name: 'latitude-gnomon-blade', triangles: kit.gnomon.triangles };
    if (part === 'cradleLeft') return { name: 'cradle-left-index-plate', triangles: kit.cradleLeft.triangles };
    if (part === 'cradleRight') return { name: 'cradle-right-index-plate', triangles: kit.cradleRight.triangles };
    if (part === 'cradleBase') return { name: 'tilt-cradle-base', triangles: kit.cradleBase.triangles };
    if (part === 'plaque') return { name: 'analemma-eot-plaque', triangles: kit.analemmaPlaque.triangles };
    const packed = g.packKitMeshes(kit);
    return { name: 'print-bed-kit-180mm', triangles: packed.flatMap((mesh) => mesh.triangles) };
  }

  function exportStl(latitude, part) {
    const geometry = root.SundialGeometry;
    const params = { latitude, gridStep: 0.9 };
    const kit = geometry.generateKit(params);
    const selected = meshForPart(kit, part);
    const buffer = root.SundialSTL.encodeBinarySTL(selected.triangles, selected.name);
    const validation = root.SundialSTL.validateBinarySTL(buffer);
    if (!validation.valid) throw new Error('internal STL validation failed');
    downloadBlob('sundial-' + selected.name + '-lat' + latitude.toFixed(1) + '.stl', new Blob([buffer], { type: 'application/octet-stream' }));
    return selected.name + ' (' + selected.triangles.length + ' triangles)';
  }

  function exportDialSvg(latitude) {
    const svg = root.SundialSVG.horizontalDialSVG({ latitude });
    downloadBlob('horizontal-dial-lat' + latitude.toFixed(1) + '.svg', new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    return 'horizontal dial SVG';
  }

  function exportAnalemmaSvg() {
    const svg = root.SundialSVG.analemmaSVG();
    downloadBlob('analemma-eot-correction-template.svg', new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    return 'analemma correction SVG';
  }

  root.SundialExporter = { downloadBlob, exportStl, exportDialSvg, exportAnalemmaSvg };
})(typeof self !== 'undefined' ? self : globalThis);

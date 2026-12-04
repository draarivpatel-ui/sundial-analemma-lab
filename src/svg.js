/* Deterministic SVG dial and correction-template generation. */
(function attachSvg(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./solar.js'));
  } else {
    root.SundialSVG = factory(root.SundialSolar);
  }
})(typeof self !== 'undefined' ? self : globalThis, function createSvg(solar) {
  'use strict';

  function f(value, digits) {
    return Number(value).toFixed(digits === undefined ? 3 : digits);
  }

  function esc(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function horizontalDialSVG(options) {
    const latitude = options && Number.isFinite(options.latitude) ? options.latitude : 45;
    const width = options && Number.isFinite(options.width) ? options.width : 108;
    const depth = options && Number.isFinite(options.depth) ? options.depth : 72;
    const margin = 15;
    const svgWidth = width + margin * 2;
    const svgHeight = depth + margin * 2 + 14;
    const cx = svgWidth / 2;
    const cy = margin + depth / 2;
    const ray = Math.hypot(width, depth) / 2 + 3;
    const out = [];
    out.push('<?xml version="1.0" encoding="UTF-8"?>');
    out.push('<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="' + f(svgWidth) + 'mm" height="' + f(svgHeight) + 'mm" viewBox="0 0 ' + f(svgWidth) + ' ' + f(svgHeight) + '">');
    out.push('  <title>SundialAnalemmaLab horizontal dial template, latitude ' + esc(f(latitude, 2)) + ' degrees</title>');
    out.push('  <desc>Hour lines use tan(theta_H)=sin(phi)tan(15 degrees H). Positive H is after apparent solar noon.</desc>');
    out.push('  <rect x="' + f(cx - width / 2) + '" y="' + f(cy - depth / 2) + '" width="' + f(width) + '" height="' + f(depth) + '" fill="none" stroke="#111" stroke-width="0.45"/>');
    out.push('  <circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="6" fill="none" stroke="#111" stroke-width="0.35"/>');
    for (const line of solar.horizontalHourLines(latitude, 6, 18)) {
      const theta = line.angleRad;
      const x2 = cx - Math.sin(theta) * ray;
      const y2 = cy - Math.cos(theta) * ray;
      const lx = cx - Math.sin(theta) * (ray + 5);
      const ly = cy - Math.cos(theta) * (ray + 5) + 1.5;
      out.push('  <line data-hour="' + line.solarHour + '" data-angle-deg="' + f(line.angleDeg, 6) + '" x1="' + f(cx) + '" y1="' + f(cy) + '" x2="' + f(x2) + '" y2="' + f(y2) + '" stroke="#111" stroke-width="0.32"/>');
      if (line.solarHour % 3 === 0) {
        out.push('  <text x="' + f(lx) + '" y="' + f(ly) + '" font-family="serif" font-size="4" text-anchor="middle" fill="#111">' + line.solarHour + '</text>');
      }
    }
    out.push('  <line x1="' + f(cx) + '" y1="' + f(cy - depth / 2) + '" x2="' + f(cx) + '" y2="' + f(cy + depth / 2) + '" stroke="#777" stroke-width="0.18" stroke-dasharray="2 1"/>');
    out.push('  <text x="' + f(cx) + '" y="' + f(svgHeight - 4) + '" font-family="serif" font-size="4" text-anchor="middle" fill="#111">Horizontal dial phi=' + esc(f(latitude, 2)) + ' deg; align noon line north-south</text>');
    out.push('</svg>');
    return out.join('\n') + '\n';
  }

  function analemmaSVG() {
    const width = 120;
    const height = 92;
    const cx = 34;
    const cy = 43;
    const sx = 5.2;
    const sy = 0.82;
    const out = [];
    out.push('<?xml version="1.0" encoding="UTF-8"?>');
    out.push('<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="' + width + 'mm" height="' + height + 'mm" viewBox="0 0 ' + width + ' ' + height + '">');
    out.push('  <title>SundialAnalemmaLab analemma and Equation-of-Time correction plaque template</title>');
    out.push('  <rect x="2" y="2" width="' + (width - 4) + '" height="' + (height - 4) + '" fill="none" stroke="#111" stroke-width="0.4"/>');
    out.push('  <line x1="' + f(cx - 25) + '" y1="' + f(cy) + '" x2="' + f(cx + 25) + '" y2="' + f(cy) + '" stroke="#999" stroke-width="0.18"/>');
    out.push('  <line x1="' + f(cx) + '" y1="' + f(cy - 25) + '" x2="' + f(cx) + '" y2="' + f(cy + 25) + '" stroke="#999" stroke-width="0.18"/>');
    const pts = solar.analemmaSeries().map((p) => f(cx + p.xDegrees * sx) + ',' + f(cy - p.yDegrees * sy));
    out.push('  <polyline points="' + pts.join(' ') + ' ' + pts[0] + '" fill="none" stroke="#111" stroke-width="0.65"/>');
    for (const day of [1, 32, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335]) {
      const p = solar.analemmaPoint(day);
      out.push('  <circle data-day="' + day + '" cx="' + f(cx + p.xDegrees * sx) + '" cy="' + f(cy - p.yDegrees * sy) + '" r="0.85" fill="#111"/>');
    }
    const ex = 67;
    const ey = 13;
    const ew = 48;
    const eh = 58;
    out.push('  <rect x="' + ex + '" y="' + ey + '" width="' + ew + '" height="' + eh + '" fill="none" stroke="#111" stroke-width="0.3"/>');
    const curve = [];
    for (let day = 1; day <= 365; day += 1) {
      const eot = solar.equationOfTimeMinutes(day, 12);
      const x = ex + ((day - 1) / 364) * ew;
      const y = ey + eh / 2 - (eot / 17) * (eh / 2 - 2);
      curve.push(f(x) + ',' + f(y));
    }
    out.push('  <polyline points="' + curve.join(' ') + '" fill="none" stroke="#111" stroke-width="0.45"/>');
    out.push('  <line x1="' + ex + '" y1="' + f(ey + eh / 2) + '" x2="' + f(ex + ew) + '" y2="' + f(ey + eh / 2) + '" stroke="#999" stroke-width="0.18"/>');
    out.push('  <text x="' + f(ex + ew / 2) + '" y="82" font-family="serif" font-size="3.5" text-anchor="middle" fill="#111">Equation of Time, minutes, day 1-365</text>');
    out.push('  <text x="' + f(cx) + '" y="82" font-family="serif" font-size="3.5" text-anchor="middle" fill="#111">analemma at mean noon</text>');
    out.push('</svg>');
    return out.join('\n') + '\n';
  }

  return {
    horizontalDialSVG,
    analemmaSVG
  };
});

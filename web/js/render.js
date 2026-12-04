/* Canvas renderers for the offline sundial studio. */
(function attachRender(root) {
  'use strict';

  function ctx2d(canvas) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    return ctx;
  }

  function text(ctx, value, x, y, size, color, align) {
    ctx.fillStyle = color || '#1d2935';
    ctx.font = size + 'px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y);
  }

  function line(ctx, x1, y1, x2, y2, color, width, dash) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash || []);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawDial(canvas, state) {
    const solar = root.SundialSolar;
    const geom = root.SundialGeometry.DEFAULTS;
    const ctx = ctx2d(canvas);
    const cx = canvas.width * 0.52;
    const cy = canvas.height * 0.53;
    const scale = Math.min((canvas.width - 130) / geom.plateWidth, (canvas.height - 120) / geom.plateDepth);
    const px = (x) => cx + x * scale;
    const py = (y) => cy - y * scale;

    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f3dfb9';
    ctx.strokeStyle = '#1d2935';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(px(-geom.plateWidth / 2), py(geom.plateDepth / 2), geom.plateWidth * scale, geom.plateDepth * scale);
    ctx.fill();
    ctx.stroke();

    const ray = Math.hypot(geom.plateWidth, geom.plateDepth) / 2 + 3;
    for (const hourLine of solar.horizontalHourLines(state.latitude, 6, 18)) {
      const theta = hourLine.angleRad;
      const x2 = -Math.sin(theta) * ray;
      const y2 = Math.cos(theta) * ray;
      line(ctx, px(0), py(0), px(x2), py(y2), hourLine.hourOffset === 0 ? '#743d1d' : '#4e6070', hourLine.hourOffset === 0 ? 2.8 : 1.6);
      const lx = -Math.sin(theta) * (ray + 6);
      const ly = Math.cos(theta) * (ray + 6);
      text(ctx, String(hourLine.solarHour), px(lx), py(ly), 15, '#344657');
    }

    ctx.strokeStyle = '#b45f24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px(0), py(0), geom.hubRadius * scale, 0, Math.PI * 2);
    ctx.stroke();

    const pathPoints = [];
    for (let hour = 6; hour <= 18.001; hour += 0.1) {
      const tip = solar.shadowTip(state.latitude, state.day, hour, state.pinHeight);
      if (tip && Math.abs(tip.x) < geom.plateWidth / 2 && Math.abs(tip.y) < geom.plateDepth / 2) pathPoints.push(tip);
    }
    if (pathPoints.length > 1) {
      ctx.strokeStyle = 'rgb(32 107 120 / .38)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      pathPoints.forEach((p, i) => {
        if (i === 0) ctx.moveTo(px(p.x), py(p.y));
        else ctx.lineTo(px(p.x), py(p.y));
      });
      ctx.stroke();
    }

    const position = solar.solarPosition(state.latitude, state.day, state.hour);
    const tip = solar.shadowTip(state.latitude, state.day, state.hour, state.pinHeight);
    if (tip) {
      line(ctx, px(0), py(0), px(tip.x), py(tip.y), '#17202a', 5);
      ctx.fillStyle = '#17202a';
      ctx.beginPath();
      ctx.arc(px(tip.x), py(tip.y), 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#b45f24';
    ctx.beginPath();
    ctx.arc(px(0), py(0), 7, 0, Math.PI * 2);
    ctx.fill();

    text(ctx, 'N', cx, py(geom.plateDepth / 2 + 9), 18, '#206b78');
    text(ctx, 'shadow path on day ' + state.day, 115, 28, 15, '#607080', 'left');
    const status = position.aboveHorizon
      ? 'altitude ' + position.altitudeDeg.toFixed(2) + '°, azimuth ' + position.azimuthDeg.toFixed(2) + '°'
      : 'Sun below horizon';
    text(ctx, status, canvas.width - 24, 28, 15, '#206b78', 'right');
    return { position, tip };
  }

  function drawAnalemma(canvas, state) {
    const solar = root.SundialSolar;
    const ctx = ctx2d(canvas);
    const cx = canvas.width / 2;
    const cy = canvas.height / 2 - 10;
    const sx = 48;
    const sy = 7.2;
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    line(ctx, cx - 190, cy, cx + 190, cy, '#c9bda7', 1);
    line(ctx, cx, cy - 220, cx, cy + 220, '#c9bda7', 1);

    const points = solar.analemmaSeries();
    ctx.strokeStyle = '#1d2935';
    ctx.lineWidth = 3;
    ctx.beginPath();
    points.forEach((p, i) => {
      const x = cx + p.xDegrees * sx;
      const y = cy - p.yDegrees * sy;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();

    for (const day of [1, 32, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335]) {
      const p = solar.analemmaPoint(day);
      ctx.fillStyle = '#b45f24';
      ctx.beginPath();
      ctx.arc(cx + p.xDegrees * sx, cy - p.yDegrees * sy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    const now = solar.analemmaPoint(state.day);
    ctx.fillStyle = '#206b78';
    ctx.beginPath();
    ctx.arc(cx + now.xDegrees * sx, cy - now.yDegrees * sy, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, 'declination', cx - 8, cy - 238, 14, '#607080', 'right');
    text(ctx, 'mean-time east-west offset', cx, canvas.height - 20, 14, '#607080');
    text(ctx, 'day ' + state.day + ': δ ' + now.declinationDeg.toFixed(2) + '°, EoT ' + now.eotMinutes.toFixed(2) + ' min', cx, 24, 15, '#206b78');
  }

  function drawEoT(canvas, state) {
    const solar = root.SundialSolar;
    const ctx = ctx2d(canvas);
    const left = 55;
    const right = canvas.width - 30;
    const top = 70;
    const bottom = canvas.height - 70;
    const mid = (top + bottom) / 2;
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#1d2935';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(left, top, right - left, bottom - top);
    for (const value of [-15, -10, -5, 0, 5, 10, 15]) {
      const y = mid - (value / 17) * ((bottom - top) / 2 - 8);
      line(ctx, left, y, right, y, value === 0 ? '#9b8f79' : '#ddd2bf', value === 0 ? 1.5 : 1);
      text(ctx, String(value), left - 16, y, 12, '#607080', 'right');
    }
    ctx.strokeStyle = '#1d2935';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let day = 1; day <= 365; day += 1) {
      const x = left + ((day - 1) / 364) * (right - left);
      const eot = solar.equationOfTimeMinutes(day, 12);
      const y = mid - (eot / 17) * ((bottom - top) / 2 - 8);
      if (day === 1) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    const x = left + ((state.day - 1) / 364) * (right - left);
    const eot = solar.equationOfTimeMinutes(state.day, 12);
    const y = mid - (eot / 17) * ((bottom - top) / 2 - 8);
    line(ctx, x, top, x, bottom, '#b45f24', 1.5, [4, 4]);
    ctx.fillStyle = '#206b78';
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, 'Equation of Time (minutes)', canvas.width / 2, 28, 16, '#1d2935');
    text(ctx, 'day 1', left, bottom + 28, 12, '#607080');
    text(ctx, 'day 365', right, bottom + 28, 12, '#607080');
    text(ctx, eot.toFixed(2) + ' min', x, y - 20, 14, '#206b78');
  }

  root.SundialRender = { drawDial, drawAnalemma, drawEoT };
})(typeof self !== 'undefined' ? self : globalThis);

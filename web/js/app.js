/* Offline studio controller. */
(function attachApp() {
  'use strict';

  const solar = window.SundialSolar;
  const geometry = window.SundialGeometry;
  const render = window.SundialRender;
  const exporter = window.SundialExporter;

  const el = {
    latitude: document.getElementById('latitude'),
    day: document.getElementById('day'),
    hour: document.getElementById('hour'),
    pinHeight: document.getElementById('pinHeight'),
    latitudeOut: document.getElementById('latitudeOut'),
    dayOut: document.getElementById('dayOut'),
    hourOut: document.getElementById('hourOut'),
    heightOut: document.getElementById('heightOut'),
    readout: document.getElementById('readout'),
    sunStatus: document.getElementById('sunStatus'),
    rules: document.getElementById('rules'),
    dialCanvas: document.getElementById('dialCanvas'),
    analemmaCanvas: document.getElementById('analemmaCanvas'),
    eotCanvas: document.getElementById('eotCanvas'),
    play: document.getElementById('play'),
    reset: document.getElementById('reset'),
    partSelect: document.getElementById('partSelect'),
    exportStl: document.getElementById('exportStl'),
    exportDialSvg: document.getElementById('exportDialSvg'),
    exportAnalemmaSvg: document.getElementById('exportAnalemmaSvg'),
    exportStatus: document.getElementById('exportStatus')
  };

  let playing = false;
  let frameHandle = 0;
  let lastTime = 0;

  function state() {
    return {
      latitude: Number(el.latitude.value),
      day: Number(el.day.value),
      hour: Number(el.hour.value),
      pinHeight: Number(el.pinHeight.value)
    };
  }

  function updateRules(latitude) {
    const check = geometry.geometrySelfCheck({ latitude, gridStep: 2 });
    const rows = [
      ['clearance', check.rules.clearanceMm.toFixed(2) + ' mm'],
      ['structural wall', check.rules.structuralWallMm.toFixed(2) + ' mm'],
      ['plate wall under grooves', check.rules.remainingPlateWallMm.toFixed(2) + ' mm'],
      ['packed bed', check.packedBounds.width.toFixed(1) + ' × ' + check.packedBounds.depth.toFixed(1) + ' mm'],
      ['manifold meshes', check.meshReports.every((r) => r.manifold) ? 'pass' : 'fail'],
      ['latitude detents', '20°–60° / 5°']
    ];
    el.rules.innerHTML = rows.map((row) => '<dt>' + row[0] + '</dt><dd>' + row[1] + '</dd>').join('');
  }

  function draw() {
    const s = state();
    el.latitudeOut.value = s.latitude.toFixed(1) + '°';
    el.dayOut.value = String(Math.round(s.day));
    el.hourOut.value = s.hour.toFixed(2);
    el.heightOut.value = s.pinHeight.toFixed(0) + ' mm';

    const dialInfo = render.drawDial(el.dialCanvas, s);
    render.drawAnalemma(el.analemmaCanvas, s);
    render.drawEoT(el.eotCanvas, s);

    const eot = solar.equationOfTimeMinutes(s.day, s.hour);
    const decl = solar.solarDeclinationDeg(s.day, s.hour);
    el.readout.value = 'δ ' + decl.toFixed(3) + '°\nEoT ' + eot.toFixed(3) + ' min\n' +
      (dialInfo.tip ? 'shadow x ' + dialInfo.tip.x.toFixed(2) + ' mm, y ' + dialInfo.tip.y.toFixed(2) + ' mm' : 'no shadow: Sun below horizon');
    el.sunStatus.textContent = dialInfo.position.aboveHorizon
      ? 'altitude ' + dialInfo.position.altitudeDeg.toFixed(2) + '°, azimuth ' + dialInfo.position.azimuthDeg.toFixed(2) + '°'
      : 'Sun below horizon';
    updateRules(s.latitude);
  }

  function animate(time) {
    if (!playing) return;
    if (!lastTime || time - lastTime > 55) {
      lastTime = time;
      const nextDay = Number(el.day.value) + 1;
      el.day.value = nextDay > 365 ? 1 : nextDay;
      draw();
    }
    frameHandle = requestAnimationFrame(animate);
  }

  for (const input of [el.latitude, el.day, el.hour, el.pinHeight]) {
    input.addEventListener('input', draw);
  }
  el.play.addEventListener('click', () => {
    playing = !playing;
    el.play.textContent = playing ? 'Pause animation' : 'Animate year';
    if (playing) {
      lastTime = 0;
      frameHandle = requestAnimationFrame(animate);
    } else {
      cancelAnimationFrame(frameHandle);
    }
  });
  el.reset.addEventListener('click', () => {
    playing = false;
    cancelAnimationFrame(frameHandle);
    el.play.textContent = 'Animate year';
    el.latitude.value = 45;
    el.day.value = 172;
    el.hour.value = 12;
    el.pinHeight.value = 35;
    draw();
  });
  el.exportStl.addEventListener('click', () => {
    try {
      el.exportStatus.value = 'Exported ' + exporter.exportStl(state().latitude, el.partSelect.value) + '.';
    } catch (error) {
      el.exportStatus.value = 'STL export failed: ' + error.message;
    }
  });
  el.exportDialSvg.addEventListener('click', () => {
    el.exportStatus.value = 'Exported ' + exporter.exportDialSvg(state().latitude) + '.';
  });
  el.exportAnalemmaSvg.addEventListener('click', () => {
    el.exportStatus.value = 'Exported ' + exporter.exportAnalemmaSvg() + '.';
  });

  draw();
})();

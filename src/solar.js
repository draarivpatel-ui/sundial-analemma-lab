/* Deterministic solar geometry for sundials: declination, Equation of Time,
   exact horizontal hour lines, solar vectors, and shadow tips. */
(function attachSolar(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SundialSolar = factory();
  }
})(typeof self !== 'undefined' ? self : globalThis, function createSolar() {
  'use strict';

  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;

  function assertDay(day) {
    if (!Number.isFinite(day) || day < 1 || day > 365) {
      throw new RangeError('day must be in the non-leap-year range 1..365');
    }
  }

  function clampLatitude(latitudeDeg) {
    if (!Number.isFinite(latitudeDeg) || Math.abs(latitudeDeg) > 66.5) {
      throw new RangeError('latitude must be finite and within +/-66.5 degrees');
    }
    return latitudeDeg;
  }

  function fractionalYear(day, solarHour) {
    assertDay(day);
    const hour = solarHour === undefined ? 12 : solarHour;
    if (!Number.isFinite(hour) || hour < 0 || hour > 24) {
      throw new RangeError('solarHour must be in the range 0..24');
    }
    return (2 * Math.PI / 365) * (day - 1 + (hour - 12) / 24);
  }

  // NOAA low-precision solar-position series. The result is deterministic and
  // accurate to roughly arcminute scale for the present era.
  function solarDeclinationRad(day, solarHour) {
    const g = fractionalYear(day, solarHour);
    return 0.006918
      - 0.399912 * Math.cos(g)
      + 0.070257 * Math.sin(g)
      - 0.006758 * Math.cos(2 * g)
      + 0.000907 * Math.sin(2 * g)
      - 0.002697 * Math.cos(3 * g)
      + 0.00148 * Math.sin(3 * g);
  }

  function solarDeclinationDeg(day, solarHour) {
    return solarDeclinationRad(day, solarHour) * RAD;
  }

  // The annual-frequency terms are dominated by orbital eccentricity; the
  // semiannual terms are dominated by axial obliquity. Their sum is exactly
  // the NOAA Equation-of-Time series used here, including its small offset.
  function equationOfTimeComponents(day, solarHour) {
    const g = fractionalYear(day, solarHour);
    const constantMinutes = 229.18 * 0.000075;
    const eccentricityMinutes = 229.18 * (
      0.001868 * Math.cos(g)
      - 0.032077 * Math.sin(g)
    );
    const obliquityMinutes = 229.18 * (
      -0.014615 * Math.cos(2 * g)
      - 0.040849 * Math.sin(2 * g)
    );
    return {
      eccentricityMinutes,
      obliquityMinutes,
      constantMinutes,
      totalMinutes: constantMinutes + eccentricityMinutes + obliquityMinutes
    };
  }

  function equationOfTimeMinutes(day, solarHour) {
    return equationOfTimeComponents(day, solarHour).totalMinutes;
  }

  // Exact horizontal-dial hour-line relation, evaluated in a quadrant-safe
  // form: tan(theta_H) = sin(phi) tan(15 degrees * H), with H in hours from
  // noon. Positive angles are west of the noon line in the northern sign
  // convention used by the dial templates.
  function hourLineAngleRad(latitudeDeg, hourOffset) {
    clampLatitude(latitudeDeg);
    if (!Number.isFinite(hourOffset)) throw new RangeError('hourOffset must be finite');
    const phi = latitudeDeg * DEG;
    const h = hourOffset * 15 * DEG;
    return Math.atan2(Math.sin(phi) * Math.sin(h), Math.cos(h));
  }

  function hourLineAngleDeg(latitudeDeg, hourOffset) {
    return hourLineAngleRad(latitudeDeg, hourOffset) * RAD;
  }

  function horizontalHourLines(latitudeDeg, firstHour, lastHour) {
    const first = firstHour === undefined ? 6 : firstHour;
    const last = lastHour === undefined ? 18 : lastHour;
    const lines = [];
    for (let hour = first; hour <= last; hour += 1) {
      lines.push({
        solarHour: hour,
        hourOffset: hour - 12,
        angleDeg: hourLineAngleDeg(latitudeDeg, hour - 12),
        angleRad: hourLineAngleRad(latitudeDeg, hour - 12)
      });
    }
    return lines;
  }

  // Unit vector toward the Sun in a horizon frame: x east, y north, z up.
  // Hour angle is positive toward the west after local apparent solar noon.
  function sunVector(latitudeDeg, day, solarHour) {
    clampLatitude(latitudeDeg);
    assertDay(day);
    if (!Number.isFinite(solarHour) || solarHour < 0 || solarHour > 24) {
      throw new RangeError('solarHour must be in the range 0..24');
    }
    const phi = latitudeDeg * DEG;
    const delta = solarDeclinationRad(day, solarHour);
    const h = (solarHour - 12) * 15 * DEG;
    const cosDelta = Math.cos(delta);
    return {
      x: -cosDelta * Math.sin(h),
      y: Math.cos(phi) * Math.sin(delta) - Math.sin(phi) * cosDelta * Math.cos(h),
      z: Math.sin(phi) * Math.sin(delta) + Math.cos(phi) * cosDelta * Math.cos(h),
      declinationRad: delta,
      hourAngleRad: h
    };
  }

  function solarPosition(latitudeDeg, day, solarHour) {
    const v = sunVector(latitudeDeg, day, solarHour);
    const horizontal = Math.hypot(v.x, v.y);
    return {
      vector: v,
      altitudeDeg: Math.asin(Math.max(-1, Math.min(1, v.z))) * RAD,
      azimuthDeg: Math.atan2(v.x, v.y) * RAD,
      horizontalLength: horizontal,
      aboveHorizon: v.z > 0
    };
  }

  // Intersection of the ray from the tip of a vertical pin of height
  // gnomonHeightMm with the z=0 dial plane. Coordinates use x east, y north.
  function shadowTip(latitudeDeg, day, solarHour, gnomonHeightMm) {
    if (!Number.isFinite(gnomonHeightMm) || gnomonHeightMm <= 0) {
      throw new RangeError('gnomonHeightMm must be positive');
    }
    const v = sunVector(latitudeDeg, day, solarHour);
    if (v.z <= 0) return null;
    const scale = gnomonHeightMm / v.z;
    const x = -v.x * scale;
    const y = -v.y * scale;
    return {
      x,
      y,
      lengthMm: Math.hypot(x, y),
      solarZenithAngleDeg: Math.acos(Math.max(-1, Math.min(1, v.z))) * RAD,
      altitudeDeg: Math.asin(Math.max(-1, Math.min(1, v.z))) * RAD
    };
  }

  // For a fixed mean-time reading, the analemma coordinates can be expressed
  // in degrees on the celestial sphere. One minute of time is 15 arcminutes,
  // so the east-west coordinate is EoT/4 degrees; north-south is declination.
  function analemmaPoint(day) {
    assertDay(day);
    return {
      day,
      xDegrees: equationOfTimeMinutes(day, 12) / 4,
      yDegrees: solarDeclinationDeg(day, 12),
      eotMinutes: equationOfTimeMinutes(day, 12),
      declinationDeg: solarDeclinationDeg(day, 12)
    };
  }

  function analemmaSeries() {
    const points = [];
    for (let day = 1; day <= 365; day += 1) points.push(analemmaPoint(day));
    return points;
  }

  function scanEquationOfTimeExtrema() {
    let minimum = { value: Infinity, day: 1 };
    let maximum = { value: -Infinity, day: 1 };
    for (let day = 1; day <= 365; day += 1) {
      const value = equationOfTimeMinutes(day, 12);
      if (value < minimum.value) minimum = { value, day };
      if (value > maximum.value) maximum = { value, day };
    }
    return { minimum, maximum };
  }

  return {
    DEG,
    RAD,
    fractionalYear,
    solarDeclinationRad,
    solarDeclinationDeg,
    equationOfTimeComponents,
    equationOfTimeMinutes,
    hourLineAngleRad,
    hourLineAngleDeg,
    horizontalHourLines,
    sunVector,
    solarPosition,
    shadowTip,
    analemmaPoint,
    analemmaSeries,
    scanEquationOfTimeExtrema
  };
});

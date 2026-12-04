'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const solar = require('../src/solar.js');

function closeTo(actual, expected, tolerance, message) {
  assert.ok(Math.abs(actual - expected) <= tolerance, message || ('expected ' + actual + ' to be within ' + tolerance + ' of ' + expected));
}

test('horizontal hour-line trigonometry is exact and antisymmetric', () => {
  for (const latitude of [20, 35, 45, 60]) {
    const phi = latitude * solar.DEG;
    for (let hour = -5; hour <= 5; hour += 1) {
      const expected = Math.atan(Math.sin(phi) * Math.tan(hour * 15 * solar.DEG)) / solar.DEG;
      closeTo(solar.hourLineAngleDeg(latitude, hour), expected, 1e-11);
      closeTo(solar.hourLineAngleDeg(latitude, hour), -solar.hourLineAngleDeg(latitude, -hour), 1e-11);
    }
  }
  closeTo(solar.hourLineAngleDeg(45, 1), 10.728583121609056, 1e-10);
  closeTo(solar.hourLineAngleDeg(0, 1), 0, 1e-12);
  closeTo(Math.abs(solar.hourLineAngleDeg(45, 6)), 90, 1e-9);
});

test('hour lines enumerate apparent solar time 6 through 18 by default', () => {
  const lines = solar.horizontalHourLines(45);
  assert.equal(lines.length, 13);
  assert.deepEqual(lines.map((line) => line.solarHour), [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
  closeTo(lines[6].angleDeg, 0, 1e-12);
});

test('solar declination reaches seasonal extrema with correct signs', () => {
  closeTo(solar.solarDeclinationDeg(172), 23.45, 0.08);
  closeTo(solar.solarDeclinationDeg(355), -23.42, 0.08);
  closeTo(solar.solarDeclinationDeg(80), 0, 0.15);
  for (let day = 1; day <= 365; day += 1) {
    const decl = solar.solarDeclinationDeg(day);
    assert.ok(decl >= -23.45 && decl <= 23.46);
  }
});

test('Equation-of-Time extrema occur near -14.2 min in February and +16.4 min in November', () => {
  const extrema = solar.scanEquationOfTimeExtrema();
  closeTo(extrema.minimum.value, -14.2, 0.12);
  assert.ok(extrema.minimum.day >= 40 && extrema.minimum.day <= 48);
  closeTo(extrema.maximum.value, 16.4, 0.08);
  assert.ok(extrema.maximum.day >= 300 && extrema.maximum.day <= 309);
  closeTo(solar.equationOfTimeMinutes(45, 12), -14.256967884674669, 1e-12);
  closeTo(solar.equationOfTimeMinutes(305, 12), 16.379093745342722, 1e-12);
});

test('eccentricity, obliquity, and constant components sum exactly to total EoT', () => {
  for (const day of [1, 32, 75, 172, 244, 305, 365]) {
    const c = solar.equationOfTimeComponents(day, 12);
    closeTo(c.eccentricityMinutes + c.obliquityMinutes + c.constantMinutes, c.totalMinutes, 1e-12);
    assert.ok(Math.abs(c.eccentricityMinutes) < 8);
    assert.ok(Math.abs(c.obliquityMinutes) < 11);
  }
});

test('sun vector is unit length and vertical-pin shadow obeys ray intersection', () => {
  for (const [lat, day, hour] of [[45, 172, 12], [45, 172, 9], [0, 80, 12], [60, 355, 13], [-30, 355, 10]]) {
    const v = solar.sunVector(lat, day, hour);
    closeTo(Math.hypot(v.x, v.y, v.z), 1, 1e-12);
    const tip = solar.shadowTip(lat, day, hour, 35);
    if (v.z > 0) {
      closeTo(tip.x, -35 * v.x / v.z, 1e-10);
      closeTo(tip.y, -35 * v.y / v.z, 1e-10);
      closeTo(Math.hypot(tip.x, tip.y), tip.lengthMm, 1e-10);
    } else {
      assert.equal(tip, null);
    }
  }
  const noon = solar.shadowTip(0, 80, 12, 35);
  assert.ok(Math.hypot(noon.x, noon.y) < 0.5);
});

test('morning and afternoon shadows fall on opposite east-west sides', () => {
  const morning = solar.shadowTip(45, 172, 9, 35);
  const afternoon = solar.shadowTip(45, 172, 15, 35);
  assert.ok(morning.x < 0);
  assert.ok(afternoon.x > 0);
  closeTo(morning.y, afternoon.y, 2.5);
});

test('analemma coordinates relate EoT and declination exactly', () => {
  for (const day of [1, 45, 91, 172, 244, 305, 365]) {
    const p = solar.analemmaPoint(day);
    closeTo(p.xDegrees, p.eotMinutes / 4, 1e-12);
    closeTo(p.yDegrees, p.declinationDeg, 1e-12);
  }
  const series = solar.analemmaSeries();
  assert.equal(series.length, 365);
  assert.equal(series[0].day, 1);
  assert.equal(series[364].day, 365);
});

test('invalid domain inputs are rejected', () => {
  assert.throws(() => solar.solarDeclinationDeg(0), /day/);
  assert.throws(() => solar.solarDeclinationDeg(366), /day/);
  assert.throws(() => solar.hourLineAngleDeg(67, 1), /latitude/);
  assert.throws(() => solar.shadowTip(45, 172, 12, 0), /gnomonHeight/);
  assert.throws(() => solar.sunVector(45, 172, 25), /solarHour/);
});

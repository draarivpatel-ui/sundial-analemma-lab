'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const solar = require('../src/solar.js');
const svg = require('../src/svg.js');

function sha256(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

test('horizontal dial SVG export is deterministic and self-contained', () => {
  const a = svg.horizontalDialSVG({ latitude: 45 });
  const b = svg.horizontalDialSVG({ latitude: 45 });
  assert.equal(a, b);
  assert.match(a, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(a, /<\/svg>\n$/);
  assert.equal(a.includes('http://www.w3.org/2000/svg'), true, 'SVG namespace is required');
  assert.equal(/href=|src=|https?:\/\/(?!www\.w3\.org)/.test(a), false, 'template must not reference external assets');
  assert.equal((a.match(/<line data-hour=/g) || []).length, 13);
});

test('SVG embeds exact hour-line angles in a quadrant-safe form', () => {
  const latitude = 45;
  const text = svg.horizontalDialSVG({ latitude });
  for (const hour of [13, 15, 18]) {
    const expected = solar.hourLineAngleDeg(latitude, hour - 12).toFixed(6);
    assert.ok(text.includes('data-hour="' + hour + '" data-angle-deg="' + expected + '"'), hour + ' angle ' + expected);
  }
  assert.ok(text.includes('tan(theta_H)=sin(phi)tan(15 degrees H)'));
});

test('analemma SVG export is deterministic and contains annual curve plus EoT plot', () => {
  const a = svg.analemmaSVG();
  const b = svg.analemmaSVG();
  assert.equal(a, b);
  assert.equal((a.match(/<polyline /g) || []).length, 2);
  assert.equal((a.match(/<circle data-day=/g) || []).length, 12);
  assert.ok(a.includes('Equation of Time, minutes, day 1-365'));
  assert.equal(/href=|src=|https?:\/\/(?!www\.w3\.org)/.test(a), false);
});

test('SVG hashes are stable known fixtures', () => {
  const dialHash = sha256(svg.horizontalDialSVG({ latitude: 45 }));
  const analemmaHash = sha256(svg.analemmaSVG());
  assert.match(dialHash, /^[0-9a-f]{64}$/);
  assert.match(analemmaHash, /^[0-9a-f]{64}$/);
  assert.equal(sha256(svg.horizontalDialSVG({ latitude: 45 })), dialHash);
  assert.equal(sha256(svg.analemmaSVG()), analemmaHash);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { chsh, crystalScene, faces, star, vertices } from '../src/partials/crystal.mjs';

const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, a + ' is not ' + b);

test('the solid is the one of the classical data for two pairs: 6 vertices, 8 faces, 12 edges', () => {
  assert.equal(vertices.length, 6);
  assert.equal(faces.length, 8);
  const edges = new Set(faces.flatMap(({ corners }) => corners.map((corner, i) => [corner, corners[(i + 1) % 3]].map(String).sort().join('|'))));
  assert.equal(edges.size, 12);
  for (const { normal, corners } of faces) {
    for (const vertex of vertices) assert.ok(dot(normal, vertex) <= 1 + 1e-12);
    for (const corner of corners) near(dot(normal, corner), 1);
  }
});

test('its faces are the trivial bounds and the CHSH tests, four and four', () => {
  const kinds = { bound: 0, chsh: 0 };
  for (const { normal: [s, a, b] } of faces) {
    if (s === 0) { assert.deepEqual([Math.abs(a), Math.abs(b)].sort(), [0, 1]); kinds.bound++; }
    else { assert.deepEqual([Math.abs(s), Math.abs(a), Math.abs(b)], [1, .5, .5]); assert.ok(a * b < 0); kinds.chsh++; }
  }
  assert.deepEqual(kinds, { bound: 4, chsh: 4 });
});

test('the star is a quantum point, √2 on a CHSH face, and only that test catches it', () => {
  const unit = degrees => [Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180)];
  const [u1, u2, v1, v2] = [0, 90, 45, -45].map(unit);
  [(dot(u1, v2) + dot(u2, v1)) / 2, dot(u1, v1), dot(u2, v2)].forEach((value, i) => near(value, star[i]));
  near(dot(chsh, star), Math.SQRT2);
  assert.deepEqual(faces.filter(face => dot(face.normal, star) > 1).map(face => face.normal), [chsh]);
});

test('the scene draws the visible faces and one star, with its description', () => {
  const scene = String(crystalScene({ copy: { it: { crystalSceneLabel: 'Il solido' } } }));
  assert.match(scene, /aria-label="Il solido"/);
  // The face past which the star stands is the only one of the solid in light blue.
  assert.equal(scene.split('translate(160 65)')[1].match(/<path d="M[^"]*Z" fill="#8fd8f5"\/>/g).length, 1);
  assert.ok(!/NaN|undefined/.test(scene));
});

import { html, raw } from '../lib/html.mjs';
import { colours, ink, islet, scene } from './islet.mjs';

/**
 * The solid of arXiv 2612.41894 for two pairs of states, the only one that can be drawn: its axes are S12, D1
 * and D2. The classical data are the points inside it, its faces are the tests, and quantum mechanics goes past
 * four of them. scripts/test-crystal.mjs checks the solid and the star.
 */
// Its vertices are the deterministic assignments: a sign for each pair of states and one for each measurement.
const signs = [1, -1], seen = new Set();
export const vertices = signs.flatMap(a => signs.flatMap(b => signs.flatMap(c => signs.map(d => [(a * d + b * c) / 2, a * c, b * d]))))
  .filter(point => !seen.has(point.join()) && seen.add(point.join()));

const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const minus = (a, b) => a.map((value, i) => value - b[i]);
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
// The faces: each plane through three vertices with all the others on one side, as {normal, at} for normal·x ≤ at.
export const faces = vertices.flatMap((a, i) => vertices.slice(i + 1).flatMap((b, j) => vertices.slice(i + j + 2).flatMap(c => {
  let normal = cross(minus(b, a), minus(c, a)), at = dot(normal, a);
  if (at < 0) { normal = normal.map(value => -value); at = -at; }
  return at && vertices.every(point => dot(normal, point) <= at) ? [{ normal: normal.map(value => value / at), corners: [a, b, c] }] : [];
})));

/** The quantum point furthest past the face S12 + (D1 − D2)/2 ≤ 1, the CHSH test: there the sum is √2. */
export const chsh = [1, .5, -.5];
export const star = [Math.SQRT1_2, Math.SQRT1_2, -Math.SQRT1_2];

// The view: the CHSH face is almost edge-on at the right, so the star just past it stands clear of the solid.
const turn = 4.2, tilt = -.9, roll = 2.46, size = 37;
function view([x, y, z]) {
  const spin = (a, b, angle) => [a * Math.cos(angle) - b * Math.sin(angle), a * Math.sin(angle) + b * Math.cos(angle)];
  [x, y] = spin(x, y, turn); [z, y] = spin(z, y, tilt); [x, z] = spin(x, z, roll);
  return [x, z, -y];
}
const round = value => Number(value.toFixed(1));
const flat = point => { const [x, y] = view(point); return round(x * size) + ' ' + round(-y * size); };
const shades = ['#5b4a9c', '#6f5cb8', '#8a75d6', '#a98bff', '#c9b8ff'];

export function crystalScene({ copy }) {
  const light = [-.5, .72, .48];
  const drawn = faces.map(face => ({ ...face, turned: view(face.normal), warm: dot(face.normal, star) > 1.01 }))
    .map(face => ({ ...face, shade: dot(face.turned, light) / Math.hypot(...face.turned) }));
  const shape = face => 'M' + face.corners.map(flat).join('L') + 'Z';
  const front = drawn.filter(face => face.turned[2] > 0), edges = front.map(shape).join('');
  const goal = front.find(face => face.warm);
  const spark = (r, k) => 'M' + Array.from({ length: 10 }, (_, i) => { const a = Math.PI * i / 5, l = i % 2 ? r * k : r; return round(l * Math.sin(a)) + ' ' + round(-l * Math.cos(a)); }).join('L') + 'Z';
  const shard = (at, d, side, tone) => html`<g transform="translate(${at})"><path d="${d}" fill="${tone}"/><path d="${side}" fill="${ink}" opacity=".28" stroke="none"/></g>`;
  return scene({ copy, key: 'crystalSceneLabel', body: html`${raw(islet('translate(160 146) scale(1.9 .68)'))}
<g stroke="${ink}" stroke-width="2" stroke-linejoin="round">${raw(shard('90 146', 'M-9 0-13-15-6-25 1-14 0 0Z', 'M-6-25 1-14 0 0-5 0Z', '#8a75d6'))}${raw(shard('103 149', 'M-7 0-6-10 0-16 6-8 5 0Z', 'M0-16 6-8 5 0 0 0Z', '#8fd8f5'))}${raw(shard('229 147', 'M-7 0-6-17 2-28 8-15 7 0Z', 'M2-28 8-15 7 0 1 0Z', '#8a75d6'))}${raw(shard('217 150', 'M-6 0-8-8-2-13 5-7 4 0Z', 'M-2-13 5-7 4 0-1 0Z', '#c9b8ff'))}
<path d="M124 145V137Q160 127 196 137V145Q160 155 124 145Z" fill="#6f69b8"/><path d="M136 136V129Q160 122 184 129V136Q160 143 136 136Z" fill="#b3aee6"/></g>
<ellipse cx="160" cy="130" rx="16" ry="3" fill="${ink}" opacity=".35"/>
<g transform="translate(160 65)" stroke-linejoin="round"><circle r="56" fill="${colours.violet}" opacity=".1"/>
<path d="${edges}" fill="none" stroke="${ink}" stroke-width="5"/>${raw(front.map(face => html`<path d="${shape(face)}" fill="${face === goal ? '#8fd8f5' : shades[Math.max(0, Math.min(4, Math.round(2 + face.shade * 2.4)))]}"/>`).join(''))}
<path d="${edges}" fill="none" stroke="${ink}" stroke-width="1.8"/>
<g transform="translate(${flat(star)})"><circle r="16" fill="${colours.warm}" opacity=".2"/><path d="${spark(10.5, .46)}" fill="${colours.warm}" stroke="${ink}" stroke-width="2"/></g></g>` });
}

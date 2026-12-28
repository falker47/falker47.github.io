import { html, raw } from '../lib/html.mjs';
import { colours, ink, islet, scene } from './islet.mjs';

/**
 * One of the trees that OEIS A290667 counts for n = 14, the first term added to the entry: 28 vertices,
 * 14 of each colour, no symmetry. Each vertex is [the vertex it grows from, x, y], with the root at the
 * origin; its colour is the parity of its distance from the root. scripts/test-trees.mjs checks it.
 */
export const tree = [
  [-1, 0, 0], [0, 3, -26], [1, 22, -43], [1, -4, -51], [1, -20, -37], [2, 39, -57], [5, 52, -72],
  [2, 18, -64], [3, -20, -66], [7, 13, -84], [9, 27, -97], [2, 44, -37], [3, -1, -73], [10, 18, -114],
  [5, 59, -53], [8, -26, -85], [4, -35, -54], [7, 32, -77], [17, 46, -92], [4, -43, -34], [16, -55, -53],
  [6, 69, -79], [20, -49, -71], [12, -5, -93], [21, 76, -96], [15, -39, -99], [22, -57, -88], [20, -69, -67],
];

/** The term of the sequence the drawn tree belongs to. */
export const drawn = { n: 14, count: 4890747 };

export const depth = (vertices, i) => vertices[i][0] < 0 ? 0 : 1 + depth(vertices, vertices[i][0]);

// Round dots of one size as a single path: a line of no length with round ends.
const dots = (list, colour, size) => html`<path d="${list.map(([, x, y]) => `M${x} ${y}h0`).join('')}" stroke="${colour}" stroke-width="${size}"/>`;

export function treeScene({ copy }) {
  // The more vertices a branch carries, the thicker it is.
  const size = tree.map(() => 1);
  for (let i = tree.length - 1; i > 0; i--) size[tree[i][0]] += size[i];
  const branches = new Map();
  for (let i = 1; i < tree.length; i++) {
    const [from, x, y] = tree[i], [, x0, y0] = tree[from], width = Math.round(1.8 + Math.sqrt(size[i]) * 1.15);
    branches.set(width, (branches.get(width) ?? '') + `M${x0} ${y0}Q${Math.round((x0 * 2 + x) / 3)} ${Math.round((y0 + y) / 2)} ${x} ${y}`);
  }
  const wood = (colour, border) => [...branches].map(([width, d]) => html`<path d="${d}" stroke="${colour}" stroke-width="${width + border}"/>`).join('');
  const crown = tree.filter((_, i) => depth(tree, i) > 1), colour = parity => tree.filter((_, i) => depth(tree, i) % 2 === parity);
  return scene({ copy, key: 'treesLabel', body: html`${raw(islet('translate(160 138) scale(1.5 .9)'))}
<g transform="translate(157 137)" fill="none" stroke-linecap="round">${raw(dots(crown, ink, 33))}${raw(dots(crown, '#0f4a5c', 30))}<g transform="translate(-2 -3)">${raw(dots(crown, '#14647a', 22))}</g>
${raw(wood(ink, 2.8))}${raw(wood('#a8603a', 0))}${raw(dots(tree, ink, 11.6))}${raw(dots(colour(0), colours.warm, 8.6))}${raw(dots(colour(1), colours.violet, 8.6))}</g>` });
}

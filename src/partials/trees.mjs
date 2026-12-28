import { html, raw } from '../lib/html.mjs';

/**
 * The first trees that OEIS A290667 counts: trees with 2n vertices, n in each part of the
 * bipartition, whose only automorphism is the identity. There is one for n = 4 and there are four for
 * n = 5 (none for n < 4). Each is a path of `spine` vertices with branches: [vertex of the path,
 * length, side], side −1 above and 1 below. scripts/test-trees.mjs counts them again from scratch.
 */
export const trees = [
  { n: 4, spine: 7, branches: [[2, 1, -1]] },
  { n: 5, spine: 9, branches: [[2, 1, -1]] },
  { n: 5, spine: 8, branches: [[4, 1, -1], [5, 1, 1]] },
  { n: 5, spine: 8, branches: [[4, 2, -1]] },
  { n: 5, spine: 7, branches: [[2, 1, -1], [3, 2, 1]] },
];

/** Vertices on a unit grid and the edges between them; the colour of a vertex is the parity of x + y. */
export function graph({ spine, branches }) {
  const vertices = Array.from({ length: spine }, (_, x) => ({ x, y: 0 }));
  const edges = vertices.slice(1).map((_, i) => [i, i + 1]);
  for (const [at, length, side] of branches) for (let i = 1, from = at; i <= length; i++) {
    vertices.push({ x: at, y: i * side });
    edges.push([from, vertices.length - 1]);
    from = vertices.length - 1;
  }
  return { vertices: vertices.map(v => ({ ...v, filled: (v.x + Math.abs(v.y)) % 2 === 0 })), edges };
}

const unit = 13.5;
// Where the path of each tree starts, in the 272×153 frame of the other covers.
const places = [[96, 28], [12, 86], [152, 86], [12, 140], [152, 120]];

function drawing(tree, [x0, y0]) {
  const { vertices, edges } = graph(tree);
  const at = v => [x0 + v.x * unit, y0 + v.y * unit];
  const path = edges.map(([a, b]) => 'M' + at(vertices[a]).join(' ') + 'L' + at(vertices[b]).join(' ')).join('');
  return html`<g class="tree"><path class="tree-edges" d="${path}"/>${raw(vertices.map(v => html`<circle class="rm-dot${v.filled ? '' : ' rm-open'}" cx="${at(v)[0]}" cy="${at(v)[1]}" r="3.6"/>`).join(''))}</g>`;
}

export function treesDrawing({ copy }) {
  const count = n => trees.filter(tree => tree.n === n).length;
  const caption = (n, y) => html`<text class="rm-label" x="8" y="${y}">a(${n}) = ${count(n)}</text>`;
  return html`<svg class="rm-chart" viewBox="0 0 272 153" role="img" data-label="treesLabel" aria-label="${copy.it.treesLabel}">
${raw(caption(4, 33))}${raw(caption(5, 64))}
${raw(trees.map((tree, i) => drawing(tree, places[i])).join('\n'))}
</svg>`;
}

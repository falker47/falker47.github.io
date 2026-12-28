import assert from 'node:assert/strict';
import test from 'node:test';
import research from '../data/research.json' with { type: 'json' };
import { above, chartX, chartY, known, open } from '../src/partials/i3322.mjs';
import { graph, trees } from '../src/partials/trees.mjs';

// Every tree on m vertices, one per isomorphism class, grown a leaf at a time.
const neighbours = (size, edges) => {
  const list = Array.from({ length: size }, () => []);
  for (const [a, b] of edges) { list[a].push(b); list[b].push(a); }
  return list;
};
const rooted = (list, node, parent) => '(' + list[node].filter(next => next !== parent).map(next => rooted(list, next, node)).sort().join('') + ')';
const canonical = (size, edges) => {
  const list = neighbours(size, edges);
  return list.map((_, root) => rooted(list, root, -1)).sort()[0];
};
function allTrees(size) {
  let level = [[]];
  for (let count = 1; count < size; count++) {
    const seen = new Map();
    for (const edges of level) for (let at = 0; at < count; at++) {
      const next = [...edges, [at, count]];
      seen.set(canonical(count + 1, next), next);
    }
    level = [...seen.values()];
  }
  return level;
}
const balanced = (size, edges) => {
  const list = neighbours(size, edges), colour = Array(size).fill(null), queue = [0];
  colour[0] = 0;
  while (queue.length) for (const node of [queue.pop()]) for (const next of list[node]) if (colour[next] === null) { colour[next] = 1 - colour[node]; queue.push(next); }
  assert.ok(!colour.includes(null), 'connected');
  return colour.filter(Boolean).length * 2 === size;
};
// A tree has only the identity when its rooted versions, one per vertex, are all different.
const asymmetric = (size, edges) => {
  const list = neighbours(size, edges);
  return new Set(list.map((_, root) => rooted(list, root, -1))).size === size;
};

test('the drawing shows every tree that A290667 counts for n = 4 and n = 5', () => {
  assert.deepEqual(research.sequences.map(item => item.id), ['A290667']);
  for (const n of [1, 2, 3, 4, 5]) {
    const expected = allTrees(2 * n).filter(edges => balanced(2 * n, edges) && asymmetric(2 * n, edges)).map(edges => canonical(2 * n, edges)).sort();
    assert.equal(expected.length, [0, 0, 0, 1, 4][n - 1], 'a(' + n + ')');
    const drawn = trees.filter(tree => tree.n === n).map(tree => {
      const { vertices, edges } = graph(tree);
      assert.equal(vertices.length, 2 * n);
      assert.equal(edges.length, 2 * n - 1);
      assert.equal(vertices.filter(v => v.filled).length, n, 'half of the vertices are filled');
      assert.ok(edges.every(([a, b]) => vertices[a].filled !== vertices[b].filled), 'neighbours have different colours');
      assert.equal(new Set(vertices.map(v => v.x + ',' + v.y)).size, vertices.length, 'no two vertices share a place');
      return canonical(2 * n, edges);
    }).sort();
    assert.deepEqual(drawn, expected, 'n = ' + n);
  }
});

test('the I3322 chart states the ranges of the paper', () => {
  const paper = research.papers.find(item => item.id === 'I3322');
  assert.deepEqual([known, open, above], [[2, 3, 4], { from: 5, to: 11 }, { k: 12, excess: 6 }]);
  for (const lang of ['it', 'en']) assert.match(paper.line[lang], new RegExp(`\\b${open.from}\\b.*\\b${above.k}\\b`));
  assert.ok(chartY(above.excess) < chartY(0) && chartX(open.from) > chartX(4) && chartX(above.k) > chartX(open.to));
});

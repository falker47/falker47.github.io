import assert from 'node:assert/strict';
import test from 'node:test';
import research from '../data/research.json' with { type: 'json' };
import { bellScene, test3322 } from '../src/partials/i3322.mjs';
import { depth, drawn, tree } from '../src/partials/trees.mjs';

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

// The formula of the entry in whole numbers. b[i][j] counts the rooted trees without symmetries with i
// vertices of the root's colour and j of the other: under a root the subtrees are all different.
function entry(last) {
  const size = 2 * last, grid = () => Array.from({ length: size + 1 }, () => Array(size + 1).fill(0n));
  const b = grid(), under = grid();
  under[0][0] = 1n;
  for (let total = 1; total <= size; total++) {
    for (let i = 1; i <= total; i++) b[i][total - i] = under[i - 1][total - i];
    // A subtree starts with the other colour, so its two counts change place.
    for (let i = 1; i <= total; i++) {
      const [x, y, count] = [total - i, i, b[i][total - i]];
      if (!count) continue;
      const before = under.map(row => [...row]);
      let ways = 1n;
      for (let k = 1; k * total <= size; k++) {
        ways = ways * (count - BigInt(k - 1)) / BigInt(k);
        for (let p = k * x; p <= size; p++) for (let q = k * y; p + q <= size; q++) under[p][q] += ways * before[p - k * x][q - k * y];
      }
    }
  }
  return Array.from({ length: last }, (_, index) => {
    const n = index + 1;
    let both = 2n * b[n][n], rooted = 0n;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) both -= b[i][j] * b[n - j][n - i];
    for (let i = 1; i <= n; i++) rooted += b[i][n - i];
    return Number((both - rooted) / 2n);
  });
}

test('the drawn tree is one of those that A290667 counts for n = 14', () => {
  assert.deepEqual(research.sequences.map(item => item.id), ['A290667']);
  const size = 2 * drawn.n, edges = tree.slice(1).map(([from], i) => [from, i + 1]);
  assert.equal(tree.length, size);
  assert.ok(edges.every(([from, to]) => from >= 0 && from < to), 'every vertex grows from an earlier one');
  assert.ok(balanced(size, edges), 'half of the vertices in each colour');
  assert.equal(tree.filter((_, i) => depth(tree, i) % 2).length, drawn.n, 'the colours follow the two parts');
  assert.ok(asymmetric(size, edges), 'only the identity');
  assert.ok(tree.every(([, x, y], i) => tree.every(([, u, v], j) => i === j || Math.hypot(x - u, y - v) > 12)), 'no two vertices touch');
});

test('the text states the terms of A290667 as its formula gives them', () => {
  const terms = entry(drawn.n);
  for (const n of [1, 2, 3, 4, 5]) {
    assert.equal(allTrees(2 * n).filter(edges => balanced(2 * n, edges) && asymmetric(2 * n, edges)).length, terms[n - 1], 'a(' + n + ')');
  }
  assert.equal(terms[drawn.n - 1], drawn.count);
  const { line } = research.sequences[0];
  for (const [lang, locale] of [['it', 'it-IT'], ['en', 'en-GB']]) {
    assert.ok(line[lang].includes(new Intl.NumberFormat(locale).format(drawn.count)) && line[lang].includes(String(2 * drawn.n)), lang);
  }
});

test('the I3322 scene has two laboratories with three measurements and two outcomes', () => {
  assert.deepEqual([...test3322.settings, ...test3322.outcomes].join(''), '3322');
  const scene = bellScene({ copy: { it: { i3322SceneLabel: 'x' } } });
  const [marks] = [...scene.matchAll(/<path d="([^"]+)" stroke="#d9d6f4"/g)].map(match => match[1]);
  assert.equal(marks.match(/M/g).length, 3, 'three marks on the dial');
  assert.equal([...scene.matchAll(/<circle cx="-34" cy="[-\d.]+" r="3.7"/g)].length, 2, 'two lamps');
  assert.equal([...scene.matchAll(/<use href="#lab-3322"/g)].length, 1, 'the second laboratory mirrors the first');
  const paper = research.papers.find(item => item.id === 'I3322');
  assert.match(paper.title, /up to local dimension eleven is 1\/4$/);
  for (const [lang, numbers] of [['it', /1\/4 fino a dimensione locale undici .* almeno dodici/], ['en', /1\/4 up to local dimension eleven .* at least twelve/]]) assert.match(paper.line[lang], numbers);
});

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import research from '../data/research.json' with { type: 'json' };
import data from '../data/ringmin.json' with { type: 'json' };
import it from '../data/i18n/it.json' with { type: 'json' };
import en from '../data/i18n/en.json' with { type: 'json' };
import { chart, circles, configurations, smallestGap } from '../src/partials/ringmin.mjs';
import { steps, stepsScene, wheel, wheelScene } from '../src/partials/rings.mjs';
import { CERTIFIED, commitOf, importRingmin, readAsymptoticConstant } from './import-ringmin.mjs';

const tolerance = 1e-4;
const source = join(homedir(), 'sources', 'ringmin');

test('the snapshot holds the twelve certified optima and the asymptotic table', () => {
  assert.deepEqual(data.optima.map(item => item.n), Array.from({ length: CERTIFIED.to - CERTIFIED.from + 1 }, (_, i) => i + CERTIFIED.from));
  for (const { n, R_float64, ordering, positions, floating_circles } of data.optima) {
    assert.ok(R_float64 > 0, 'n = ' + n);
    assert.deepEqual([...ordering].sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i + 1), 'n = ' + n + ': radii 1..n');
    assert.equal(positions.length, n);
    assert.ok(positions.every((angle, i) => angle >= 0 && angle < 2 * Math.PI && (i === 0 || angle > positions[i - 1])), 'n = ' + n + ': increasing angles');
    assert.ok(floating_circles.every(radius => ordering.includes(radius)), 'n = ' + n + ': floating circles are radii');
  }
  assert.deepEqual(data.asymptotic.map(row => row.n), Array.from({ length: 16 }, (_, i) => i + 3));
  assert.deepEqual(data.asymptotic.filter(row => row.certified).map(row => row.n), data.optima.map(item => item.n));
  for (const { n, ratio } of data.asymptotic) {
    assert.ok(ratio > 0 && ratio < 1 / 8, 'n = ' + n + ': R(n)/n² stays below 1/8');
    const optimum = data.optima.find(item => item.n === n);
    if (optimum) assert.ok(Math.abs(ratio - optimum.R_float64 / (n * n)) < 1e-9, 'n = ' + n + ': the table matches the optimum');
  }
  const ratios = data.asymptotic.map(row => row.ratio);
  assert.deepEqual(ratios, [...ratios].sort((a, b) => a - b), 'R(n)/n² grows with n');
});

test('in every configuration each pair of circles is tangent or apart', () => {
  for (const optimum of data.optima) {
    const list = circles(optimum);
    assert.equal(list.length, optimum.n);
    for (const circle of list) {
      // Every outer circle touches the central one: its centre lies at R + r from the origin.
      assert.ok(Math.abs(Math.hypot(circle.x, circle.y) - (optimum.R_float64 + circle.r)) < 1e-9, 'n = ' + optimum.n + ': radius ' + circle.r + ' touches the centre');
    }
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const gap = Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y) - list[i].r - list[j].r;
      assert.ok(gap >= -tolerance, `n = ${optimum.n}: circles ${list[i].r} and ${list[j].r} overlap by ${-gap}`);
    }
    // An optimum is rigid somewhere: at least one pair is tangent.
    assert.ok(Math.abs(smallestGap(optimum)) <= tolerance, 'n = ' + optimum.n + ': a tangent pair exists');
    assert.equal(list.filter(circle => circle.floating).length, optimum.floating_circles.length);
  }
});

test('an overlapping drawing fails the same check', () => {
  const [first] = data.optima;
  const squeezed = { ...first, R_float64: first.R_float64 * .5 };
  assert.ok(smallestGap(squeezed) < -tolerance);
});

test('the snapshot matches the reference checkout', { skip: !existsSync(source) && 'reference checkout unavailable' }, t => {
  const committed = JSON.parse(readFileSync(new URL('../data/ringmin.json', import.meta.url), 'utf8'));
  if (commitOf(source) !== committed.source.commit) return t.skip('the reference checkout is at another commit: run scripts/import-ringmin.mjs');
  assert.deepEqual(importRingmin(source), committed);
});

test('the certified interval for C* lies above 1/8 and above every finite value', () => {
  const { lower, upper, lowerSource, upperSource } = data.constant;
  assert.ok(1 / 8 < lower && lower < upper && upper < 1 / (2 * Math.PI), 'ordered bounds');
  assert.ok(data.asymptotic.every(row => row.ratio < lower), 'R(n)/n² for n ≤ 18 stays below the interval');
  assert.ok(upper - lower < 1e-7, 'a short interval');
  for (const text of [lowerSource, upperSource]) assert.match(text, /arXiv 2609\.13630v6/);
  // The same bounds in the text of Paper II on the site, rounded outwards to eight decimals, and seven decimals of C*.
  const second = research.papers.find(item => item.id === 'II'), range = (Math.floor(lower * 1e8) / 1e8).toFixed(8) + '\u00a0<\u00a0C*\u00a0<\u00a0' + (Math.ceil(upper * 1e8) / 1e8).toFixed(8);
  assert.equal(lower.toFixed(7), upper.toFixed(7), 'seven decimals');
  assert.ok(second.line.en.includes(range), 'the interval in the English text');
  assert.ok(second.line.it.includes(range.replaceAll('.', ',')), 'the interval in the Italian text');
  assert.ok(second.highlight.en.includes(lower.toFixed(7)) && second.highlight.it.includes(lower.toFixed(7).replace('.', ',')), 'the seven decimals');
});

test('the importer reads the interval of the main theorem and rejects sources without it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ringmin-'));
  mkdirSync(join(dir, 'paper_assets', 'journal_p2_v6'), { recursive: true });
  const tex = join(dir, 'paper_assets', 'journal_p2_v6', 'main.tex');
  const theorem = (lower, last = '\\frac17') => ' ' + lower + '<\\Cstar<C_1:=\\frac1{4\\pi}+\\frac{\\sqrt3}{36}\n +\\frac{\\sqrt3}{6\\pi}\\arcsin' + last + '=0.140861936\\dots';
  writeFileSync(tex, theorem('0.1408'));
  assert.deepEqual([readAsymptoticConstant(dir).lower, readAsymptoticConstant(dir).upper], [.1408, .140861937]);
  writeFileSync(tex, 'no bound here');
  assert.throws(() => readAsymptoticConstant(dir), /no interval for C\*/);
  writeFileSync(tex, theorem('0.1408', '\\frac18'));
  assert.throws(() => readAsymptoticConstant(dir), /another upper bound/);
  writeFileSync(tex, theorem('0.12'));
  assert.throws(() => readAsymptoticConstant(dir), /Inconsistent/);
});

const copy = { it, en }, ctx = { copy, t: key => it[key] };

test('Paper I shows one drawing for each certified configuration', () => {
  const grid = configurations(ctx), count = pattern => [...grid.matchAll(pattern)].length;
  assert.equal(count(/<div class="rm-cell">/g), data.optima.length);
  assert.equal(count(/<circle class="rm-centre"/g), data.optima.length);
  assert.equal(count(/<circle class="rm-(?:circle|floating)"/g), data.optima.reduce((sum, item) => sum + item.n, 0));
  assert.equal(count(/<circle class="rm-floating"/g), data.optima.reduce((sum, item) => sum + item.floating_circles.length, 0));
  // The caption names the first and the last n.
  for (const lang of ['it', 'en']) assert.match(copy[lang].ringminGridCaption, new RegExp(`\\b${data.optima[0].n}\\b.*\\b${data.optima.at(-1).n}\\b`));
});

test('Paper II is a chart on true scales, with the certified interval of C*', () => {
  // R(n)/n² rises from the zero line on one scale, n runs to the right on a 1/n scale ending at n = ∞,
  // filled dots are certified and hollow ones not, and the C* line sits on the same vertical scale, at
  // least as thick as the certified interval.
  const drawing = chart(ctx);
  assert.match(drawing, /<svg class="rm-chart" viewBox="0 0 272 153"/, '16:9');
  const points = [...drawing.matchAll(/<circle class="rm-dot( rm-open)?" cx="([\d.]+)" cy="([\d.]+)" r="3"\/>/g)]
    .map(([, open, x, y]) => ({ open: Boolean(open), x: Number(x), y: Number(y) }));
  assert.equal(points.length, data.asymptotic.length, 'one dot per n');
  assert.equal([...drawing.matchAll(/<circle class="rm-dot(?: rm-open)?" cx="[\d.]+" cy="[\d.]+" r="2.4"\/>/g)].length, 2, 'two smaller dots in the legend');
  assert.deepEqual(points.map(item => item.open), data.asymptotic.map(row => !row.certified), 'hollow dots are the non-exhaustive values');
  const zero = Number(drawing.match(/<line class="rm-axis" x1="[\d.]+" y1="([\d.]+)" x2="[\d.]+" y2="\1"\/>/)[1]);
  const scales = points.map((item, i) => (zero - item.y) / data.asymptotic[i].ratio);
  assert.ok(Math.max(...scales) - Math.min(...scales) < .02 * scales[0], 'each dot is R(n)/n² on one scale from zero');
  const first = data.asymptotic[0].n, slope = (points[1].x - points[0].x) / (1 / first - 1 / data.asymptotic[1].n);
  assert.ok(points.every((item, i) => Math.abs(item.x - points[0].x - slope * (1 / first - 1 / data.asymptotic[i].n)) < .05), 'n runs on a 1/n scale');
  const line = drawing.match(/<line class="rm-arc" x1="[\d.]+" y1="([\d.]+)" x2="[\d.]+" y2="\1" stroke-width="([\d.]+)"\/>/);
  assert.ok(line && Math.abs(zero - Number(line[1]) - scales[0] * (data.constant.lower + data.constant.upper) / 2) < .2, 'the C* line is on the same scale');
  assert.ok(Number(line[2]) >= scales[0] * (data.constant.upper - data.constant.lower) - .01, 'the C* line is as thick as the certified interval');
  const infinity = Number(drawing.match(/<circle class="rm-limit" cx="([\d.]+)"/)[1]);
  assert.ok(Math.abs(infinity - points[0].x - slope / first) < .05, 'the limit dot sits at n = ∞ on the 1/n scale');
  assert.ok(points.every(item => item.y > Number(line[1])), 'every dot stays under C*');
  assert.deepEqual([...drawing.matchAll(/<text class="rm-label[^"]*"[^>]*>([^<]+)<\/text>/g)].map(match => match[1]),
    ['0,05', '0,10', 'n = 3', '4', '6', '10', '18', '∞', '0', 'C*', 'R(n)/n²', it.ringminCertified, it.ringminBestFound], 'the labels of the chart');
});

// The rings of a scene: the central circle, the lit one, closes each group; borders are part of the radius.
const rings = markup => [...markup.matchAll(/<g stroke="#0b1024" stroke-width="([\d.]+)">((?:<circle [^>]+\/>)+)<\/g>/g)].map(([, border, body]) => {
  const list = [...body.matchAll(/cx="([-\d.]+)" cy="([-\d.]+)" r="([\d.]+)" fill="([^"]+)"/g)].map(([, x, y, r, fill]) => ({ x: Number(x), y: Number(y), r: Number(r) + border / 2, fill }));
  return { centre: list.at(-1), outer: list.slice(0, -1) };
});

test('the two scenes of Ringmin draw certified configurations at their true proportions', () => {
  const drawnRings = [...rings(wheelScene({ copy })).map(ring => [wheel.n, ring]), ...rings(stepsScene({ copy })).map((ring, i) => [steps.n[i], ring])];
  assert.deepEqual(drawnRings.map(([n]) => n), [wheel.n, ...steps.n]);
  for (const [n, { centre, outer }] of drawnRings) {
    const optimum = data.optima.find(item => item.n === n), scale = Math.max(...outer.map(c => c.r)) / n;
    assert.equal(outer.length, n);
    assert.equal(centre.fill, '#ffc64d');
    assert.ok(Math.abs(centre.r - optimum.R_float64 * scale) < .15 || centre.r < 1.5, 'n = ' + n + ': the central radius');
    for (const [i, circle] of outer.entries()) {
      assert.ok(Math.abs(circle.r - optimum.ordering[i] * scale) < .15, 'n = ' + n + ': radius ' + optimum.ordering[i]);
      assert.ok(Math.abs(Math.hypot(circle.x - centre.x, circle.y - centre.y) - (optimum.R_float64 + optimum.ordering[i]) * scale) < .3, 'n = ' + n + ': it touches the centre');
    }
  }
  // The steps: the height of each centre is R(n)/n² on one scale that has C* at the dashed line.
  const scene = stepsScene({ copy }), limit = (data.constant.lower + data.constant.upper) / 2;
  const line = Number(scene.match(/<path d="M8 ([\d.]+)H/)[1]);
  const scales = rings(scene).map(({ centre }, i) => (centre.y - line) / (limit - data.asymptotic.find(row => row.n === steps.n[i]).ratio));
  assert.ok(Math.max(...scales) - Math.min(...scales) < .01 * scales[0], 'one vertical scale');
  // The descriptions name the numbers of circles that are drawn.
  for (const lang of ['it', 'en']) {
    assert.match(copy[lang].ringSceneLabel, new RegExp('\\b' + wheel.n + '\\b'));
    assert.deepEqual(copy[lang].stepsSceneLabel.match(/\d+/g).map(Number), steps.n);
  }
});

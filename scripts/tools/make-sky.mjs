import { mkdir, writeFile } from 'node:fs/promises';

/**
 * The sky behind every page (28/12/2026): paper planets, cut by hand in the manner of Wizard Quiz, in the
 * colours of the island and close to the night, and a tile of stars. src/styles/base.css hangs them.
 * Run `node scripts/tools/make-sky.mjs` after a change; the files in assets/sky are committed.
 */
// Seeded, so the sky is the same at every run.
const rng = seed => () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
const f = v => Number(v.toFixed(1));
// A disc cut by hand: straight snips around a circle, never quite on it.
const cut = (x, y, r, random, snips = 20, wobble = .022) => 'M' + Array.from({ length: snips }, (_, i) => {
  const a = (i + (random() - .5) * .5) / snips * 2 * Math.PI, d = r * (1 + (random() - .5) * 2 * wobble);
  return `${f(x + d * Math.cos(a))} ${f(y + d * Math.sin(a))}`;
}).join('L') + 'Z';
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>\n`;

// Sheets of paper one on the other, each smaller and lighter towards the light, with the edge of the one below in shade.
function sheets(x, y, r, tones, random, lean = .13) {
  return tones.map((tone, i) => {
    const k = 1 - i / tones.length * .86, rr = r * k, dx = -(r - rr) * lean * 3, dy = -(r - rr) * lean * 3.4;
    const d = cut(x + dx, y + dy, rr, random, 22 - i * 2);
    return (i ? `<path transform="translate(2.5 3.5)" d="${d}" fill="#050f1c" opacity=".28"/>` : '') + `<path d="${d}" fill="${tone}"/>`;
  }).join('');
}
function ring(x, y, rx, ry, width, tone, turn, random) {
  const arc = (k, from, to, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n, j = 1 + (random() - .5) * .02; return `${f(x + (rx + k) * j * Math.cos(a))} ${f(y + (ry + k * ry / rx) * j * Math.sin(a))}`; });
  const half = (from, to) => `M${arc(0, from, to).join('L')}L${arc(width, to, from).join('L')}Z`;
  return { back: `<path transform="rotate(${turn} ${x} ${y})" d="${half(Math.PI, 2 * Math.PI)}" fill="${tone[1]}"/>`,
    front: `<g transform="rotate(${turn} ${x} ${y})"><path transform="translate(1 4)" d="${half(0, Math.PI)}" fill="#050f1c" opacity=".3"/><path d="${half(0, Math.PI)}" fill="${tone[0]}"/></g>` };
}
// A gas planet: wavy strips of paper inside one disc.
function strips(x, y, r, tones, random, id, turn) {
  const n = tones.length, h = 2 * r / n;
  const band = i => { const top = y - r + i * h, pts = Array.from({ length: 9 }, (_, k) => `${f(x - r * 1.1 + k * r * 2.2 / 8)} ${f(top + (random() - .5) * h * .5)}`); return `M${pts.join('L')}L${f(x + r * 1.1)} ${f(y + r * 1.2)}L${f(x - r * 1.1)} ${f(y + r * 1.2)}Z`; };
  return `<clipPath id="${id}"><path d="${cut(x, y, r, random, 24)}"/></clipPath><g clip-path="url(#${id})"><path d="M${x - r * 1.2} ${y - r * 1.2}h${r * 2.4}v${r * 2.4}h${-r * 2.4}z" fill="${tones[0]}"/><g transform="rotate(${turn} ${x} ${y})">${tones.slice(1).map((tone, i) => { const d = band(i + 1); return `<path transform="translate(0 -3)" d="${d}" fill="#050f1c" opacity=".25"/><path d="${d}" fill="${tone}"/>`; }).join('')}</g></g>`;
}
const spark = (x, y, r, fill, o) => `<path d="M${x} ${f(y - r)}L${f(x + r * .22)} ${f(y - r * .22)} ${f(x + r)} ${y} ${f(x + r * .22)} ${f(y + r * .22)} ${x} ${f(y + r)} ${f(x - r * .22)} ${f(y + r * .22)} ${f(x - r)} ${y} ${f(x - r * .22)} ${f(y - r * .22)}Z" fill="${fill}" opacity="${o}"/>`;
// Stars of three sizes, one to a cell so that they never clump, and a few four-pointed ones, some gold, placed
// by hand: they stand in the margins of the first screen, far from its titles and names.
function stars(size, count, sparks, seed) {
  const random = rng(seed), groups = [[], [], []], cells = Math.ceil(Math.sqrt(count));
  for (let i = 0; i < cells * cells && i < count; i++) {
    const x = ((i % cells) + .12 + random() * .76) * size / cells, y = (Math.floor(i / cells) + .12 + random() * .76) * size / cells;
    groups[Math.floor(random() ** 1.6 * 3)].push(`M${f(x)} ${f(y)}h0`);
  }
  const body = groups.map((g, i) => g.length ? `<path d="${g.join('')}" stroke-width="${[1.3, 1.9, 2.6][i]}" opacity="${[.4, .5, .6][i]}"/>` : '').join('');
  const lit = sparks.map(([x, y, r, gold]) => spark(x, y, r, gold ? '#ffc64d' : '#c9d7e2', '.5'));
  return svg(size, size, `<g fill="none" stroke="#c9d7e2" stroke-linecap="round">${body}</g>${lit.join('')}`);
}
const folder = new URL('../../assets/sky/', import.meta.url);
await mkdir(folder, { recursive: true });
const out = (name, text) => writeFile(new URL(name, folder), text);

{
  const random = rng(47), band = ring(210, 170, 172, 40, 26, ['#5f5138', '#393329'], -20, random);
  await out('ringed.svg', svg(420, 340, band.back + sheets(210, 170, 112, ['#262250', '#312a61', '#3c3373', '#483e85'], random) + band.front));
}
await out('striped.svg', svg(300, 300, strips(150, 150, 140, ['#113844', '#154551', '#10333f', '#19515d', '#133d48', '#0f2f3b'], rng(12), 'disc', -14)));
await out('moon.svg', svg(100, 100, sheets(50, 50, 42, ['#4d3d2c', '#634c33', '#7a5e3c'], rng(9))));
await out('stars.svg', stars(720, 90, [[455, 352, 6.5, true], [640, 585, 5], [262, 640, 6, true], [40, 300, 5]], 909));

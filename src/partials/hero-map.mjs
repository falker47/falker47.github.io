import data from '../../data/ringmin.json' with { type: 'json' };
import { raw } from '../lib/html.mjs';
import { round, swing, trace } from './about-studies.mjs';
import { gamepad } from './icons.mjs';
import { chartFrame, circles, limitRatio, reach } from './ringmin.mjs';

// The drawings of the four doors in the hero, one per tab of "I miei progetti", in the line language of
// "Su di me" (the st-* strokes of sections.css). Decorative: the door's words say it all.

// Software: a window with its app, a phone and a gamepad, one for each category.
const software = `<rect class="st-gh" x="15" width="142" height="96" rx="6"/><rect class="st-pn" y="14" width="148" height="98" rx="6"/>
<path class="st-ln" d="M0 32h148"/><path class="st-qt" d="M9 23h2m5 0h2m5 0h2M15 51h11m-11 9h8m-8 9h11"/><path class="st-br" d="M44 46h65m-65 7h40"/><rect class="st-bk" x="44" y="63" width="76" height="19" rx="3"/>
<rect class="st-pn" x="126" y="48" width="43" height="79" rx="8"/><rect class="st-bk" x="133" y="64" width="29" height="21" rx="3"/><path class="st-qt" d="M133 93h27m-27 7h18"/><path class="st-br" d="m143 109 3 3 7-7"/>
<g transform="translate(10 78) scale(2.5)"><path class="st-pn" d="${gamepad[0]}"/><path class="st-br" d="${gamepad[1]}"/><circle class="st-pt quiet" cx="16.3" cy="10" r=".7"/><circle class="st-pt quiet" cx="18.2" cy="12.3" r=".7"/></g>`;

// Modding: a piece that fits the structure around it, lifted out of its old place (the same outline, dashed).
const piece = 'M62 25h58v27h-14v19h14v27H62V80H48V43h14Z';
const modding = `<path class="st-qt" d="M0 35h34v72H0ZM140 35h28v72h-28ZM34 61h14m58 0h34M17 107v10h137v-10M8 48h18M8 58h10M8 91h18m122-43h12m-12 43h12"/>
<path class="st-gh" transform="translate(34 -22)" d="${piece}"/><path class="st-dt" d="M92 21 114 3m6 96 34-22"/><path class="st-pn" d="${piece}"/><path class="st-br" d="m71 47 12 12 15-16M83 59v23m29 24 4 4 9-10"/>
<circle class="st-pt" cx="71" cy="47" r="2.4"/><circle class="st-pt" cx="98" cy="43" r="2.4"/><circle class="st-pt" cx="83" cy="82" r="2.4"/>`;

// Research: the certified optimum for n = 7 and, small beside it, the certified values of R(n)/n² under
// the line of their limit C* (n runs evenly here; the Research tab has the chart on true scales).
function research() {
  const optimum = data.optima.find(item => item.n === 7), scale = 69 / reach(optimum);
  const ring = circles(optimum).map(({ x, y, r }) => `<circle cx="${round(x * scale)}" cy="${round(y * scale)}" r="${round(r * scale)}"/>`);
  const [left, zero] = [76, 38], y = ratio => round(zero - ratio / chartFrame.yMax * 92);
  const dots = data.asymptotic.filter(row => row.certified).map((row, i) => `<circle cx="${round(left + 5 + 3.1 * i)}" cy="${y(row.ratio)}" r="1.2"/>`);
  return `<g class="st-ln">${ring.join('')}</g><circle class="st-pn bob" r="${round(optimum.R_float64 * scale)}"/><circle class="st-pt" r="2"/>
<path class="st-qt" d="M${left}-62V${zero}h43"/><path class="st-gh" d="M${left} ${y(limitRatio)}h43"/><g class="st-pt quiet">${dots.join('')}</g>`;
}

// Lessons: the pendulum of "Su di me", at both ends of its swing, and the angle it traces in time.
function teaching() {
  const pivot = [44, 16], length = 84, angle = 22;
  const [bob, release, arc] = [swing(pivot, length, angle), swing(pivot, length, -angle), swing(pivot, 28, angle)];
  const at = ([cx, cy]) => `cx="${cx}" cy="${cy}"`;
  return `<path class="st-ln" d="M8 16h72"/><path class="st-qt" d="m14 16 5-6m7 6 5-6m7 6 5-6m19 6 5-6m7 6 5-6"/>
<path class="st-dt" d="M44 16v102M${release}A${length} ${length} 0 0 0 ${bob}"/><g class="st-gh"><path d="M44 16L${release}"/><circle ${at(release)} r="9"/></g>
<path class="st-br" d="M44 16L${bob}M44 44A28 28 0 0 0 ${arc}"/><circle class="st-pn bob" ${at(bob)} r="10"/><circle class="st-pt" cx="44" cy="16" r="2.4"/>
<path class="st-qt" d="M104 36v72m0-36h68"/><path class="st-br" d="${trace({ x0: 104, axis: 72, amplitude: 26, half: 15.5 })}"/>`;
}

const drawings = {
  software: ['-1 -1 171 129', software],
  modding: ['-1 2 170 116', modding],
  research: ['-54 -70 174 117', research()],
  teaching: ['7 9 166 110', teaching()],
};

/** The drawing of a door, named after the tab it opens. */
export function doorArt(id) {
  const [viewBox, art] = drawings[id];
  return raw(`<svg class="door-art" viewBox="${viewBox}" aria-hidden="true" focusable="false">${art}</svg>`);
}

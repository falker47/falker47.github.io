import { html, raw } from '../lib/html.mjs';

// The drawing beside the studies paragraph, in the language of the hero: on the left a simple
// pendulum under its law, α = −(g/L) sin θ; on the right the same law as one step of a
// simulation in Python (semi-implicit Euler) and the angle it computes, which keeps its
// amplitude because nothing damps it. Decorative: the paragraph says it all.
// The hero's Lessons door draws the same pendulum with the same two functions (hero-map.mjs).
export const round = value => Math.round(value * 10) / 10;
/** The point at the end of a thread of this length, the angle measured from the vertical. */
export const swing = ([x, y], length, degrees) => [round(x + length * Math.sin(degrees * Math.PI / 180)), round(y + length * Math.cos(degrees * Math.PI / 180))];
/** θ(t) = θ₀ cos(ωt) over two periods, one cubic per half period (controls at 0.3642 of it, the usual cosine fit). */
export const trace = ({ x0, axis, amplitude, half }) => 'M' + x0 + ' ' + (axis - amplitude) + Array.from({ length: 4 }, (_, i) => {
  const [from, to, y0, y1] = [x0 + i * half, x0 + (i + 1) * half, axis + (i % 2 ? amplitude : -amplitude), axis + (i % 2 ? -amplitude : amplitude)];
  return 'C' + [round(from + .3642 * half), y0, round(to - .3642 * half), y1, round(to), y1].join(' ');
}).join('');
const pivot = [70, 52], length = 64;
const [bob, release, ghost] = [28, -28, -5].map(degrees => swing(pivot, length, degrees));
// The angle on the axis y = 106, with samples every eighth of a period.
const [x0, span, axis, amplitude] = [14, 114, 106, 14];
const samples = Array.from({ length: 17 }, (_, i) => [Math.round(x0 + i * span / 16), Math.round(axis - amplitude * Math.cos(i * Math.PI / 4))]);

const left = `<defs><linearGradient id="studies-glass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#1c415c"/><stop offset="1" stop-color="#0b2034"/></linearGradient>
<radialGradient id="studies-light"><stop stop-color="#e4f6ff" stop-opacity=".75"/><stop offset=".45" stop-color="#a4dcff" stop-opacity=".35"/><stop offset="1" stop-color="#86d5ff" stop-opacity="0"/></radialGradient></defs>
<g transform="translate(10 22)">
<rect class="st-gh" x="8" y="-6" width="138" height="134" rx="7"/><rect class="st-pn" fill="url(#studies-glass)" width="138" height="134" rx="7"/>
<text class="studies-eq" x="69" y="27" text-anchor="middle">α = −(g/L) sin θ</text><path class="st-qt" d="M30 36h78"/>
<path class="st-ln" d="M20 52h100"/><path class="st-qt" d="m28 52 5-6m9 6 5-6m9 6 5-6m23 6 5-6m9 6 5-6m9 6 5-6"/>
<path class="st-dt" d="M70 52v76M${release.join(' ')}A${length} ${length} 0 0 0 ${bob.join(' ')}"/>
<g opacity=".4"><path class="st-gh" d="M70 52L${release.join(' ')}"/><circle class="st-gh" cx="${release[0]}" cy="${release[1]}" r="8"/></g>
<g opacity=".65"><path class="st-gh" d="M70 52L${ghost.join(' ')}"/><circle class="st-gh" cx="${ghost[0]}" cy="${ghost[1]}" r="8"/></g>
<path class="st-br" d="M70 52L${bob.join(' ')}"/><circle fill="url(#studies-light)" cx="${bob[0]}" cy="${bob[1]}" r="18"/>
<circle class="st-pn bob" fill="url(#studies-glass)" cx="${bob[0]}" cy="${bob[1]}" r="9"/><circle class="st-pt" cx="${bob[0]}" cy="${bob[1]}" r="2.2"/>
<circle class="st-pt" cx="70" cy="52" r="2.8"/><path class="st-br" d="M70 74a22 22 0 0 0 10.3-2.6"/><text class="st-vr" x="74" y="92">θ</text>
</g>`;
const right = `<g transform="translate(200 22)">
<rect class="st-gh" x="8" y="-6" width="142" height="134" rx="7"/><rect class="st-pn" fill="url(#studies-glass)" width="142" height="134" rx="7"/>
<path class="st-ln" d="M0 17h142"/><circle class="st-pt quiet" cx="10" cy="8.5" r="1.7"/><circle class="st-pt quiet" cx="17" cy="8.5" r="1.7"/><circle class="st-pt quiet" cx="24" cy="8.5" r="1.7"/>
<text class="st-fl" x="134" y="11.5" text-anchor="end">pendolo.py</text>
<g class="st-gt"><text x="9" y="30">1</text><text x="9" y="42">2</text><text x="9" y="54">3</text><text x="9" y="66">4</text><text x="9" y="78">5</text></g>
<g class="studies-code"><text x="20" y="30"><tspan class="st-kw">from</tspan> math <tspan class="st-kw">import</tspan> sin</text><text x="20" y="42"><tspan class="st-kw">def</tspan> step(th, w, dt):</text><text x="31" y="54">a = -g/L * sin(th)</text><text x="31" y="66">w = w + a * dt</text><text x="31" y="78"><tspan class="st-kw">return</tspan> th + w*dt, w</text></g>
<rect class="st-bk" x="8" y="86" width="126" height="40" rx="4"/><path class="studies-axis" d="M14 106h114"/>
<path class="st-ln trace" d="${trace({ x0, axis, amplitude, half: span / 4 })}"/>
<g class="studies-samples">${samples.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i ? 1.7 : 2.7}"/>`).join('')}</g>
<text class="st-vr small" x="129" y="123" text-anchor="end">θ(t)</text>
</g>`;

// Three pictures in one frame: the left panel, the arrow, the right panel, each with its own
// viewBox. From 600 px they make one 360 × 170 drawing; a phone draws them closer, so both panels
// fill the row.
const arrow = '<svg class="st-flow" viewBox="152 83 46 10"><path class="st-ch" d="M156 88h33"/><path class="st-ar" d="m188 84 8 4-8 4z"/><circle class="st-pt" cx="156" cy="88" r="2.6"/></svg>';
const caption = (t, key, x) => html`<text class="studies-label" x="${x}" y="176" text-anchor="middle" data-i18n="${key}">${t(key)}</text>`;
export const diptych = (t, [art, key], [art2, key2]) => html`<div class="studies-drawing"><svg viewBox="2 12 160 170">${raw(art)}${raw(caption(t, key, 79))}</svg>${raw(arrow)}<svg viewBox="195 12 160 170">${raw(art2)}${raw(caption(t, key2, 271))}</svg></div>`;

export const studiesDrawing = ({ t }) => diptych(t, [left, 'figurePhysics'], [right, 'figureSimulation']);

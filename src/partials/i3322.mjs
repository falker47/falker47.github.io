import { html, raw } from '../lib/html.mjs';
import { colours, ink, islet, scene } from './islet.mjs';

/**
 * The Bell test that gives I_3322 its name: two distant laboratories, three measurements each (the
 * three marks of the dial) with two outcomes each (the two lamps), on one entangled pair.
 */
export const test3322 = { settings: [3, 3], outcomes: [2, 2] };

const point = (x, y) => Number(x.toFixed(1)) + ' ' + Number(y.toFixed(1));
const angle = (i, settings) => (i - (settings - 1) / 2) * 1.05;
const onDial = (a, r) => point(-3 + r * Math.sin(a), -16 - r * Math.cos(a));
const lampY = i => -41 + i * 11;

// One laboratory around x = 0 with its grass at y = 0 and its telescope towards the pair, on the right.
function laboratory(settings, outcomes) {
  const marks = Array.from({ length: settings }, (_, i) => 'M' + onDial(angle(i, settings), 6.6) + 'L' + onDial(angle(i, settings), 9.2)).join('');
  const lamps = Array.from({ length: outcomes }, (_, i) => html`<circle cx="-34" cy="${lampY(i)}" r="3.7" fill="#39406b" stroke-width="1.4"/>`).join('');
  return html`${raw(islet())}<g stroke="${ink}" stroke-width="2" stroke-linejoin="round">
<path d="M-34-2V-24" stroke-width="5" stroke-linecap="round"/><path d="M-34-2V-24" stroke="#a8603a" stroke-width="2.4"/>
<rect x="-40.5" y="-48" width="13" height="25" rx="4" fill="#5a4b8c"/>${raw(lamps)}
<path d="M-22 0V-32H16V0Q-3 4-22 0Z" fill="#8f8bd6"/><path d="M8 1V-31H15V0Z" fill="#6f69b8" stroke="none"/>
<path d="M-22-36A19 19 0 0 1 16-36Z" fill="#d9d6f4"/><path d="M1-38Q2-48-1-54 9-51 12-38Z" fill="${colours.warm}" stroke-width="1.6"/>
<path d="M4-41 25-51" stroke-width="11"/><path d="M5-41.5 24-50.5" stroke="#4aa3ee" stroke-width="7.4"/><path d="M20.5-53.5 25-44" stroke-width="3.6" stroke-linecap="round"/><path d="M20.7-53 24.8-44.5" stroke="#9bdcff" stroke-width="1.6"/>
<rect x="-25" y="-37" width="44" height="6" rx="2" fill="#b3aee6"/>
<circle cx="-3" cy="-16" r="12" fill="#1a2150"/><path d="${marks}" stroke="#d9d6f4" stroke-linecap="round"/></g>`;
}

// What a laboratory does in this run: the mark its needle points to and the lamp that is lit.
const run = (settings, setting, outcome) => html`<g fill="${colours.warm}"><path d="M-3-16L${onDial(angle(setting, settings), 6)}" stroke="${colours.warm}" stroke-width="2.2" stroke-linecap="round"/><circle cx="-3" cy="-16" r="2"/><circle cx="-34" cy="${lampY(outcome)}" r="9" opacity=".22"/><circle cx="-34" cy="${lampY(outcome)}" r="3"/></g>`;

// The pair: two strands between the telescopes, which swap the front at every crossing.
function pair(x0, x1, y0) {
  const crossings = 5, per = 8, steps = crossings * per;
  const at = (i, sign) => {
    const u = i / steps, arch = Math.sin(Math.PI * u);
    return point(x0 + (x1 - x0) * u, y0 - 14 * arch + sign * 19 * arch ** .7 * Math.sin(Math.PI * crossings * u));
  };
  const strand = (from, to, sign) => 'M' + Array.from({ length: to - from + 1 }, (_, k) => at(from + k, sign)).join('L');
  const parts = [];
  for (let i = 0; i <= crossings; i++) for (const front of [false, true]) {
    const sign = (i % 2 === 0) === front ? 1 : -1;
    const d = strand(Math.max(0, i * per - per / 2), Math.min(steps, i * per + per / 2), sign);
    if (front && i % crossings) parts.push(html`<path d="${d}" stroke="var(--well)" stroke-width="8" stroke-linecap="butt"/>`);
    parts.push(html`<path d="${d}" stroke="${sign > 0 ? colours.violet : colours.warm}"/>`);
  }
  return html`<g fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${raw(parts.join(''))}</g>`;
}

export function bellScene({ copy }) {
  const { settings, outcomes } = test3322;
  // The second laboratory is the first one mirrored: both have the same dial and the same lamps.
  return scene({ copy, key: 'i3322SceneLabel', body: html`${raw(pair(98, 222, 61))}
<g transform="translate(66 124) scale(1.18)"><g id="lab-3322">${raw(laboratory(settings[0], outcomes[0]))}</g>${raw(run(settings[0], 0, 0))}</g>
<g transform="translate(254 124) scale(-1.18 1.18)"><use href="#lab-3322"/>${raw(run(settings[1], 1, 1))}</g>` });
}

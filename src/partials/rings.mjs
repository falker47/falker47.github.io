import data from '../../data/ringmin.json' with { type: 'json' };
import { html, raw } from '../lib/html.mjs';
import { colours, ink, islet, scene } from './islet.mjs';
import { circles } from './ringmin.mjs';

const fixed = value => Number(value.toFixed(1));
const optimum = n => data.optima.find(item => item.n === n);
const shades = ['#4aa3ee', colours.violet, '#d9d6f4'];

/**
 * One certified configuration with its central circle at (x, y): `reach` is the distance of its farthest
 * point. The outer circles take their colour from their size, the central one is the lit one.
 */
function ring(n, x, y, reach, border) {
  const list = circles(optimum(n)), R = optimum(n).R_float64;
  const scale = reach / Math.max(...list.map(c => Math.hypot(c.x, c.y) + c.r));
  const outer = list.map(c => html`<circle cx="${fixed(x + c.x * scale)}" cy="${fixed(y + c.y * scale)}" r="${fixed(c.r * scale - border / 2)}" fill="${shades[Math.floor((c.r - 1) * shades.length / n)]}"/>`);
  return html`<g stroke="${ink}" stroke-width="${border}">${raw(outer.join(''))}<circle cx="${x}" cy="${y}" r="${fixed(Math.max(.8, R * scale - border / 2))}" fill="${colours.warm}"/></g>`;
}

// Two wooden legs from the central circle to the grass, `drop` below it.
const legs = (x, y, drop, spread, width) => [[ink, width + 3], ['#a8603a', width]].map(([colour, size]) =>
  html`<path d="M${fixed(x - spread)} ${fixed(y + drop)}L${x} ${y} ${fixed(x + spread)} ${fixed(y + drop)}" fill="none" stroke="${colour}" stroke-width="${size}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');

/** Paper I: the certified optimum for n = 14 as a wheel on its islet, at its true proportions. */
export const wheel = { n: 14 };
export function wheelScene({ copy }) {
  const [x, y] = [160, 76];
  return scene({ copy, key: 'ringSceneLabel', body: html`${raw(islet('translate(160 147) scale(1.5 .7)'))}
${raw(legs(x, y, 71, 38, 5))}<circle cx="${x}" cy="${y}" r="40" fill="${colours.warm}" opacity=".16"/>${raw(ring(wheel.n, x, y, 68, 1.8))}` });
}

/**
 * Paper II: four certified optima on a true scale. Each central circle stands at the height of its
 * R(n)/n², with n on a 1/n scale, so the steps are even and n = ∞ is the star on the line of C*.
 */
export const steps = { n: [3, 4, 6, 12] };
export function stepsScene({ copy }) {
  const { lower, upper } = data.constant, limit = (lower + upper) / 2;
  const [left, right, top, bottom] = [36, 296, 24, 121], first = steps.n[0];
  const lowest = optimum(first).R_float64 / first ** 2;
  const places = steps.n.map(n => [fixed(left + (1 - first / n) * (right - left)), fixed(top + (limit - optimum(n).R_float64 / n ** 2) / (limit - lowest) * (bottom - top))]);
  return scene({ copy, key: 'stepsSceneLabel', body: html`<path d="M8 ${top}H${right}" stroke="${colours.warm}" stroke-width="1.6" stroke-dasharray="7 5" opacity=".75"/>
${raw(places.map(([x, y], i) => islet(`translate(${x} ${fixed(y + 32)}) scale(.62 .54)`) + legs(x, y, 31, 14, 2.4) + ring(steps.n[i], x, y, 28, 1.2)).join('\n'))}
<circle cx="${right}" cy="${top}" r="17" fill="${colours.warm}" opacity=".18"/><path d="M${right} ${top - 13}l3.6 9.4 9.4 3.6-9.4 3.6-3.6 9.4-3.6-9.4-9.4-3.6 9.4-3.6Z" fill="${colours.warm}" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/>` });
}

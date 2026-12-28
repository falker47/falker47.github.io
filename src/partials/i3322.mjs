import { html, raw } from '../lib/html.mjs';
import { chartFrame } from './ringmin.mjs';

/**
 * What arXiv 2612.40716 establishes on β_k, the maximum of I_3322 when both local dimensions are at
 * most k: exactly 1/4 for k = 2 (Pauwels), 3 and 4, open from 5 to 11, and above 1/4 + 6·10⁻⁵ at
 * k = 12. `excess` is the distance from 1/4 in units of 10⁻⁵, a strict lower bound at k = 12.
 */
export const known = [2, 3, 4], open = { from: 5, to: 11 }, above = { k: 12, excess: 6 };

const fixed = value => Number(value.toFixed(2));
const { W, H, x0, x1, yBottom } = chartFrame;
const yQuarter = 98, yAbove = 44;
export const chartX = k => fixed(x0 + (k - known[0]) / (above.k - known[0]) * (x1 - x0 - 6) + 4);
export const chartY = excess => fixed(yQuarter - excess / above.excess * (yQuarter - yAbove));

/**
 * The maximum against the local dimension, in the frame of the Ringmin chart. The dashed line is 1/4.
 * Filled dots on it are the proved values. The band covers the dimensions the paper leaves open, where
 * 1/4 is only a lower bound; its height carries no value. The arrow at k = 12 marks a lower bound too.
 */
export function bellChart({ t, copy }) {
  const text = (x, y, value, anchor = 'middle', className = 'rm-label rm-tick') => html`<text class="${className}" x="${x}" y="${y}" text-anchor="${anchor}">${value}</text>`;
  const step = chartX(3) - chartX(2), left = fixed(chartX(open.from) - step / 2), right = fixed(chartX(open.to) + step / 2);
  const top = chartY(above.excess), last = chartX(above.k);
  const ticks = [2, 3, 4, open.from, open.to, above.k].map(k => html`<line class="rm-axis" x1="${chartX(k)}" y1="${yBottom}" x2="${chartX(k)}" y2="${yBottom + 4}"/>${raw(text(chartX(k), yBottom + 17, String(k)))}`);
  return html`<svg class="rm-chart" viewBox="0 0 ${W} ${H}" role="img" data-label="i3322ChartLabel" aria-label="${copy.it.i3322ChartLabel}">
<rect class="bell-open" x="${left}" y="${top}" width="${fixed(right - left)}" height="${fixed(chartY(0) - top)}"/>
<text class="rm-label" x="${fixed((left + right) / 2)}" y="${fixed((top + chartY(0)) / 2 + 5)}" text-anchor="middle" data-i18n="i3322Open">${t('i3322Open')}</text>
<line class="rm-arc" x1="${x0}" y1="${chartY(0)}" x2="${x1}" y2="${chartY(0)}" stroke-width="1.4"/>
${raw(known.map(k => html`<circle class="rm-limit" cx="${chartX(k)}" cy="${chartY(0)}" r="3.5"/>`).join(''))}
<path class="bell-arrow" d="M${last} ${top}V${top - 18}m-4 5 4-5 4 5"/><circle class="rm-dot" cx="${last}" cy="${top}" r="3.5"/>
<line class="rm-axis" x1="${x0}" y1="12" x2="${x0}" y2="${yBottom}"/><line class="rm-axis" x1="${x0}" y1="${yBottom}" x2="${x1 + 8}" y2="${yBottom}"/>
${raw(ticks.join(''))}${raw(text(x0 - 6, yBottom + 17, 'k =', 'end'))}
${raw(text(x0 - 6, fixed(chartY(0) + 5), '1/4', 'end', 'rm-label rm-key'))}${raw(text(last - 10, top - 8, '> 1/4 + ' + above.excess + '·10⁻⁵', 'end'))}
</svg>`;
}

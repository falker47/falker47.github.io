import { html, raw } from '../lib/html.mjs';

/**
 * The covers of the Research cards that are scenes, not charts: 320×180, on the island's palette
 * (assets/home), flat shapes with one dark outline. What a scene states is exact: see i3322.mjs and trees.mjs.
 */
export const ink = '#0b1024';
export const colours = { violet: '#a98bff', warm: '#ffc64d' };
const stars = [[22, 22], [58, 48], [96, 16], [131, 34], [187, 20], [226, 40], [262, 14], [301, 46], [12, 88], [309, 96], [146, 158], [176, 166]];

const frame = (copy, key, content) => html`<svg class="scene" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" role="img" data-label="${key}" aria-label="${copy.it[key]}">${raw(content)}</svg>`;
export const sceneId = key => 'scene-' + key.replace(/(?:Scene)?Label$/, '');

export function scene({ copy, key, body }) {
  return frame(copy, key, html`<g id="${sceneId(key)}"><path d="${stars.map(([x, y]) => `M${x} ${y}h0`).join('')}" stroke="#c9d7e2" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>
${raw(body)}</g>`);
}

/** The same scene once more on a page that already draws it. */
export const sceneAgain = ({ copy, key }) => frame(copy, key, html`<use href="#${sceneId(key)}"/>`);

/** A floating piece of ground, 100 wide and 44 deep, its grass at y = 0; `at` is an SVG transform. */
export const islet = (at = '') => html`<g${raw(at && ` transform="${at}"`)} stroke-linejoin="round">
<path d="M-44 4-33 25-22 27-9 44 5 34 17 37 30 21 44 4Z" fill="#5a4b8c" stroke="${ink}" stroke-width="2"/>
<path d="M-44 4-33 25-22 27-24 6ZM-9 44 5 34 2 6-8 6ZM17 37 30 21 31 6 20 6Z" fill="#453a72"/><path d="M-22 27-9 44-8 6-18 6ZM5 34 17 37 16 6 8 6Z" fill="#7564a6"/>
<path d="M-50 0C-50-6-24-8 0-8S50-6 50 0C50 6 44 9 39 6 36 11 28 11 25 7 21 12 12 12 9 8 5 13-4 13-7 8-11 12-20 12-23 7-27 11-35 11-38 6-44 9-50 6-50 0Z" fill="#2f7f68" stroke="${ink}" stroke-width="2"/>
<path d="M-45-1C-42-5-22-6 0-6S42-5 45-1C30 3-30 3-45-1Z" fill="#4fa172"/></g>`;

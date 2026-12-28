import { bellScene } from './i3322.mjs';
import { stepsScene, wheelScene } from './rings.mjs';
import { treeScene } from './trees.mjs';

/** The picture of each result, by its id in data/research.json: its card on the home and its tile on /research/. */
export const scenes = { I: wheelScene, II: stepsScene, I3322: bellScene, A290667: treeScene };

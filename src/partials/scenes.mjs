import { crystalScene } from './crystal.mjs';
import { bellScene } from './i3322.mjs';
import { stepsScene, wheelScene } from './rings.mjs';
import { treeScene } from './trees.mjs';

/** The picture of each result, by its id in data/research.json: its card on the home and its tile on /research/. */
export const scenes = { I3322: bellScene, NC: crystalScene, I: wheelScene, II: stepsScene, A290667: treeScene };
/** The key each scene is labelled with, from which islet.mjs makes the id it can be drawn again by. */
export const sceneKeys = { I3322: 'i3322SceneLabel', NC: 'crystalSceneLabel', I: 'ringSceneLabel', II: 'stepsSceneLabel', A290667: 'treesLabel' };

/**
 * A scene as a file of its own, for the cards of the home, where five drawings would weigh on the first load:
 * scripts/tools/make-images.mjs writes it to sceneFile(id), and scripts/test-detail-pages.mjs keeps the two equal.
 */
export const sceneFile = id => '/assets/research/scene-' + id.toLowerCase() + '.svg';
export const sceneSource = (id, well) => scenes[id]({ copy: { it: {} } }).replaceAll('var(--well)', well)
  .replace(/^<svg [^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="320" height="180">') + '\n';

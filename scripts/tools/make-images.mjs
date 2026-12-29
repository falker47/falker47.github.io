import { randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sceneFile, sceneSource, scenes } from '../../src/partials/scenes.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const sources = join(homedir(), 'sources');
const portfolio = join(sources, 'Nexus-portfolio', 'assets');
const sharp = createRequire(join(homedir(), 'qa-tools', 'package.json'))('sharp');
const projectSources = {
  'prof-gecko': 'projects/prof-gecko.jpg',
  'camaleonte': 'projects/camaleonte-3-2-ratio.webp',
  'social-viewer': 'socialviewer/testers-preview.webp',
  'wizard-quiz': '../../wizard-quiz/copertina.png', // drawn with ChatGPT, the title in the quiz's own font (29/12/2026)
  'chi-l-ha-detto': 'projects/chilhadetto.webp',
  'diario-di-bordo': 'projects/diario-di-bordo-preview.webp',
  'easy-contract': '../../easy-contract/copertina.png', // drawn with ChatGPT, the title in the site's own font (29/12/2026)
  'zerofilez': 'projects/zerofilez.webp',
  'pokemon-mystery-dungeon-tools': 'projects/PMD.webp',
  'carte-senza-umanita': 'projects/csu_preview.webp',
  'panacea': 'projects/panacea.webp',
  'iban-checker': 'projects/iban-checker.webp',
  'codice-fiscale': 'projects/codice-fiscale.webp',
  'sommatrix': 'projects/sommatrix.webp',
  'crack-the-code': 'projects/crack-the-code.webp',
  'ringmin': 'projects/ringmin.webp',
};
const certificateSources = {
  'ai-and-machine-learning-engineering': 'certifications/Cert Microsoft AI & ML DR1IFS0JOA2H-full.webp',
  'data-science-professional-course': 'certifications/Certificate IBM Data Science Coursera UAD9R68X3KPX-full.webp',
  'blockchain-project-lead-specialization': 'certifications/Masterz-Spec 3300x2550-full.webp',
  'blockchain-and-digital-assets-course': 'certifications/Cert-5-ED-Master-Z-MAURIZIO-FALCONI 3300x2550-full.webp',
  'sas-programming-course': 'certifications/Certificate_SAS-1-full.webp',
  'data-structures-and-algorithms': 'certifications/Certificate-Data-Structures-and-Algorithms-full.webp',
  'financial-technology-specialization': 'certifications/Certificate-Fintech-Spec-P6-DZAVHWT3-U4-full.webp',
  'cybersecurity-professional-course': 'certifications/Certificate Google Cybersecurity Coursera 35X5VFX574YU-full.webp',
  'french-b2-2-certificate': 'certifications/French-Certif-B2-full.webp',
  'advanced-english-c1-equivalent': 'certifications/Certificate Advanced English Coursera 7PGZG57X3H9R-full.webp',
  'fullstack-developer-certification': 'certifications/Attestato Blazar Maurizio Falconi 2200x1700-full.webp',
};
// V4: certificates that the old portfolio never showed. Their originals (Coursera PDFs rendered at
// 200 dpi, the Anthropic Academy PDFs at 200 dpi, or the PNGs Coursera issued) live in <HOME>/sources/certifications/<id>.png.
const extraCertificates = new Set(['claude-with-the-anthropic-api', 'model-context-protocol-advanced-topics', 'claude-code-in-action', 'fundamentals-of-quantitative-modeling', 'understanding-financial-markets', 'greek-and-roman-mythology', 'archaeoastronomy']);
const heroes = new Set(['ringmin', 'prof-gecko', 'camaleonte', 'social-viewer']);
const assets = new Map();
const data = {};
for (const name of ['projects', 'mods', 'certifications', 'profile', 'uses']) {
  data[name] = JSON.parse(await readFile(join(root, 'data', name + '.json'), 'utf8'));
}

const generatedPrefixes = new Map();

async function sourceFrame(input, cropPosition) {
  const meta = await sharp(input).metadata();
  const original = meta.autoOrient ?? meta;
  const crop = cropPosition && Math.abs(original.width / original.height / (16 / 9) - 1) > 0.05;
  // Cropping a wide source to 16:9 also limits the available horizontal pixels.
  const nativeWidth = crop ? Math.min(original.width, Math.floor(original.height * 16 / 9)) : original.width;
  return { nativeWidth, crop: crop && cropPosition };
}

async function store(pipeline, src) {
  const { data: bytes, info } = await pipeline.toBuffer({ resolveWithObject: true });
  if (bytes.length > 300_000) throw Error(src + ' exceeds 300 KB');
  assets.set(src, bytes);
  return { src, width: info.width, height: info.height };
}

async function rendition(input, directory, filename, width, crop) {
  const resize = crop ? { width, height: Math.round(width * 9 / 16), fit: 'cover', position: crop } : { width };
  return store(sharp(input).rotate().resize({ ...resize, withoutEnlargement: true }).webp({ quality: 80, effort: 6 }),
    '/assets/' + directory + '/' + filename + '.webp');
}

async function responsive(input, directory, id, alt, widths, cropPosition) {
  const { nativeWidth, crop } = await sourceFrame(input, cropPosition);
  const variants = [];
  for (const width of new Set(widths.map(target => Math.min(target, nativeWidth)))) {
    variants.push(await rendition(input, directory, id + '-' + width, width, crop));
  }
  if (!generatedPrefixes.has(directory)) generatedPrefixes.set(directory, new Set());
  generatedPrefixes.get(directory).add(id);
  return { ...variants[0], nativeWidth, alt, variants };
}

for (const project of data.projects) {
  // The source catalogue illustrates the extension with a symbol. Reuse the parent diagram.
  const id = project.id === 'power-ringmin' ? 'ringmin' : project.id;
  const input = join(portfolio, projectSources[id]);
  const widths = heroes.has(project.id) ? [480, 960, 1440] : [480, 960];
  project.cover = await responsive(input, 'projects', id, project.cover.alt, widths, id === 'social-viewer' ? 'left' : 'centre');
}

for (const mod of data.mods.items) {
  const input = mod.id === 'hogwarts-legacy-save-editor'
    ? join(portfolio, 'projects', 'HLSE.webp') : join(sources, 'mods', mod.id + '.png');
  mod.cover = await responsive(input, 'mods', mod.id, mod.cover.alt, [480, 960], 'centre');
}

for (const cert of data.certifications) {
  // Use the same complete document for the thumbnail and the legible full view.
  const input = extraCertificates.has(cert.id) ? join(sources, 'certifications', cert.id + '.png') : join(portfolio, certificateSources[cert.id]);
  const { nativeWidth } = await sourceFrame(input);
  // Cards render 150 CSS px wide: 300 px covers 2x screens, 480 px the denser ones.
  const small = await rendition(input, 'certifications', cert.id + '-thumb-300', Math.min(300, nativeWidth));
  const large = await rendition(input, 'certifications', cert.id + '-thumb', Math.min(480, nativeWidth));
  cert.thumbnail = { ...small, variants: [small, large] };
  cert.full = await rendition(input, 'certifications', cert.id + '-full', Math.min(960, nativeWidth));
}

const portrait = join(portfolio, 'profile', 'maurizio-falconi-falker47.webp');
data.profile.photo = await responsive(portrait, 'profile', 'maurizio-falconi', data.profile.photo.alt, [480, 960]);

// The home's island (approved on 26/12/2026, never to be redrawn): cropped to its subject with 40 px of its
// own background around it. The original is painted on one flat navy, rgb(1, 17, 62); the site's ground is darker
// (--bg in src/styles/tokens.css), so that navy alone is carried to it, here and never in the original. A colour
// close to the navy follows it in part, less and less until 44 levels away, so outlines and the lamp's glow keep
// their soft edges and the drawing keeps its colours. After changing --bg, run this script again.
// AVIF with full colour resolution keeps the drawing at half the weight of WebP, within the first-load budget;
// one WebP serves older browsers. Both qualities keep the background within one level of the ground, so the
// picture has no visible edge.
{
  const frame = { left: 262, top: 139, width: 1396, height: 1001 };
  const painted = [1, 17, 62];
  const tokens = await readFile(join(root, 'src/styles/tokens.css'), 'utf8');
  const ground = tokens.match(/--bg:\s*#([\da-f]{6});/i)[1].match(/../g).map(pair => parseInt(pair, 16));
  const { data: pixels, info: raw } = await sharp(join(sources, 'home', 'isola-definitiva.png')).removeAlpha().extract(frame)
    .raw().toBuffer({ resolveWithObject: true });
  const smooth = (from, to, value) => { const t = Math.min(1, Math.max(0, (value - from) / (to - from))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < pixels.length; i += 3) {
    const offset = painted.map((level, channel) => pixels[i + channel] - level);
    const distance = Math.max(...offset.map(Math.abs));
    const follows = 1 - smooth(3, 44, distance);
    // Up to two levels away is only the noise of the flat navy: it is levelled out.
    const detail = smooth(2, 8, distance);
    for (let channel = 0; channel < 3; channel++) {
      pixels[i + channel] = Math.min(255, Math.max(0, Math.round(painted[channel] + offset[channel] * detail + (ground[channel] - painted[channel]) * follows)));
    }
  }
  const render = (width, format, options) => store(sharp(pixels, { raw: { width: raw.width, height: raw.height, channels: 3 } })
    .resize({ width }).toFormat(format, options), '/assets/home/island-night-' + width + '.' + format);
  // The name changed with the ground (28/12/2026), so no browser shows a cached picture on the new one.
  generatedPrefixes.set('home', new Set(['island', 'island-night']));
  // 800 px serve a 1440 px desktop and a 2x phone, 1212 px a 3x phone and a 1280 px laptop at 2x.
  const variants = [];
  for (const width of [800, 1212, frame.width]) variants.push(await render(width, 'avif', { quality: 55, effort: 5, chromaSubsampling: '4:4:4' }));
  const fallback = await render(800, 'webp', { quality: 86, effort: 6, smartSubsample: true });
  data.profile.island = { ...fallback, nativeWidth: frame.width, alt: data.profile.island.alt, variants };
}

// The islets of "Su di me" and of the tabs of "I miei progetti" (approved on 29/12/2026): cut-outs of pictures made with
// ChatGPT from the home's island, beside their originals and prompts in <HOME>/sources/about. The home, the little man
// and the stones are cut from the home's island; there the home stands without him (casa-vuota.py), who walks to it. A tab shows its islet small, so the forge has one size.
{
  const cut = (name, width, suffix, quality) => store(sharp(join(sources, 'about', name + '.png')).resize({ width, withoutEnlargement: true })
    .webp({ quality, alphaQuality: 90, effort: 6 }), '/assets/about/' + name + suffix + '.webp');
  for (const name of ['studi', 'percorso', 'lavoro', 'progetti', 'ricerca', 'lezioni']) {
    await cut(name, 640, '-640', 82);
    await cut(name, 1280, '', 82);
  }
  await cut('modding', 640, '-640', 82);
  for (const [name, width] of [['casa-vuota', 640], ['omino', 220], ['sasso1', 80], ['sasso2', 80]]) await cut(name, width, '', 84);
}

// The categories of "I miei progetti" and the figures of "Su di me" that have no platform mark: objects of the same islets,
// cut out one by one (29/12/2026) by <HOME>/sources/about/oggetti/taglia.py; the medal is the machine's gold porthole on the
// stall's banner (medaglia.py). A button shows them up to 72 px tall.
for (const name of ['telefono', 'controller', 'cassetta', 'puzzle', 'pergamena', 'medaglia', 'telescopio', 'zaino']) {
  await store(sharp(join(sources, 'about', 'oggetti', name + '.png')).resize({ height: 200, withoutEnlargement: true })
    .webp({ quality: 84, alphaQuality: 90, effort: 6 }), '/assets/about/' + name + '.webp');
}

// "Cosa uso": each product on an islet of its own, pictures made with ChatGPT (29/12/2026) that
// <HOME>/sources/uses/taglia.py cuts out of their ground. On the well of the site: the main islet alone, square,
// for the thumbnail; the whole drawing in 8:5 at 336 and 672 px for tall desktops; the four together for the cover.
{
  const tokens = await readFile(join(root, 'src/styles/tokens.css'), 'utf8');
  const well = tokens.match(/--well:\s*(#[\da-f]{6});/i)[1];
  // Each piece is [file, left, top, width, height]: the drawing stands in the middle of its box, as large as it fits.
  const onWell = async (width, height, pieces) => sharp({ create: { width, height, channels: 3, background: well } })
    .composite(await Promise.all(pieces.map(async ([name, left, top, w, h]) => {
      const { data: input, info } = await sharp(join(sources, 'uses', name + '.png')).resize({ width: w, height: h, fit: 'inside' }).png().toBuffer({ resolveWithObject: true });
      return { input, left: left + Math.round((w - info.width) / 2), top: top + Math.round((h - info.height) / 2) };
    }))).png().toBuffer();
  const webp = (input, width, src) => store(sharp(input).resize({ width }).webp({ quality: 84, effort: 6 }), src);
  for (const item of data.uses.items) {
    item.image = await webp(await onWell(480, 480, [[item.id + '-solo', 18, 18, 444, 444]]), 240, '/assets/uses/' + item.id + '.webp');
    const wide = await onWell(1344, 840, [[item.id, 48, 40, 1248, 760]]);
    item.wide = [await webp(wide, 336, '/assets/uses/' + item.id + '-wide-336.webp'), await webp(wide, 672, '/assets/uses/' + item.id + '-wide.webp')];
  }
  const cover = await onWell(1440, 810, [['router-solo', 60, 20, 420, 430], ['charger-solo', 740, 20, 460, 420], ['monitor-solo', 330, 370, 500, 420], ['camera-solo', 940, 370, 460, 420]]);
  for (const width of [480, 960, 1440]) await webp(cover, width, '/assets/images/uses-' + width + '.webp');
}

// The scenes of the results (src/partials/scenes.mjs): one file each for the cards of the home, and together,
// three over two under one sky, the picture that a shared link to /research/ shows. Run this script again
// after changing a scene or adding a result.
{
  const tokens = await readFile(join(root, 'src/styles/tokens.css'), 'utf8');
  const well = tokens.match(/--well:\s*(#[\da-f]{6});/i)[1];
  for (const id of Object.keys(scenes)) assets.set(sceneFile(id), Buffer.from(sceneSource(id, well)));
  if (Object.keys(scenes).length !== 5) throw Error('Lay out the shared picture again: it holds five scenes');
  const cells = Object.values(scenes).map((draw, i) => draw({ copy: { it: {} } })
    .replace('<svg ', `<svg x="${(i < 3 ? 12 : 208) + i % 3 * 392}" y="${i < 3 ? 90 : 322}" width="392" height="220" `).replaceAll('var(--well)', well));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="${well}"/>${cells.join('')}</svg>`;
  await store(sharp(Buffer.from(svg)).png({ palette: true, colours: 128, effort: 10 }), '/assets/research/results-1200.png');
}

const total = [...assets.values()].reduce((sum, bytes) => sum + bytes.length, 0);
if (total > 4_000_000) throw Error('Images exceed the 4 MB budget: ' + total);
const outputs = new Map([...assets].map(([src, bytes]) => [join(root, src.slice(1)), bytes]));
const icon = await sharp(join(root, 'assets/images/falkerlogo-native.webp')).resize(32, 32, { withoutEnlargement: true })
  .webp({ quality: 80, effort: 6 }).toBuffer();
outputs.set(join(root, 'assets/images/favicon-32.webp'), icon);
for (const [name, value] of Object.entries(data)) {
  outputs.set(join(root, 'data', name + '.json'), Buffer.from(JSON.stringify(value, null, 2) + '\n'));
}

// Finish every encode and budget check before publishing. Replace complete files atomically.
let changed = 0;
for (const [path, bytes] of outputs) {
  const prior = await readFile(path).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (prior?.equals(bytes)) continue;
  await mkdir(dirname(path), { recursive: true });
  const temporary = path + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(temporary, bytes, { flag: 'wx' });
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
  changed++;
}
// Retire only numbered renditions owned by this generator, after publishing all references.
for (const [directory, ids] of generatedPrefixes) {
  for (const file of await readdir(join(root, 'assets', directory))) {
    const match = /^(.*)-\d+\.(?:webp|avif)$/.exec(file);
    if (match && ids.has(match[1]) && !assets.has(`/assets/${directory}/${file}`)) {
      await rm(join(root, 'assets', directory, file));
      changed++;
    }
  }
}
console.log(`${assets.size} images, ${total} bytes, ${changed} files updated.`);

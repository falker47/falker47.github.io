import profile from '../../data/profile.json' with { type: 'json' };
import en from '../../data/i18n/en.json' with { type: 'json' };
import it from '../../data/i18n/it.json' with { type: 'json' };
import { address } from './language.mjs';

const copy = { it, en };
export const origin = 'https://falker47.github.io';
export const author = { '@id': origin + '/#person' };

// The same person on every page, with both roles, the subjects of the research beside those of the work and the
// profiles that tell this person from a namesake (01/01/2027).
export const person = lang => ({
  '@type': 'Person', ...author,
  name: profile.name, alternateName: profile.handle, url: origin + '/',
  image: origin + '/assets/images/maurizio-falconi-native.webp',
  jobTitle: [profile.role, copy[lang].researcherRole],
  description: copy[lang].intro,
  sameAs: [profile.links.github, profile.links.linkedin, 'https://www.instagram.com/falker47/',
    profile.links.orcid, profile.links.scholar, profile.links.oeis],
  knowsAbout: ['Applied AI', 'AI in Business Processes', 'Automation', 'Data Engineering', 'Algorithms',
    'Mathematics', 'Physics', 'Quantum Information', 'Bell Inequalities', 'Computational Geometry', 'Combinatorics'],
  subjectOf: { '@type': 'CollectionPage', '@id': origin + address('/research/', lang) + '#page',
    url: origin + address('/research/', lang), name: copy[lang].researchPageTitle },
});

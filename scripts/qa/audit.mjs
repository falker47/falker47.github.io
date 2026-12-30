import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { options, resultStates } from './browser.mjs';
import { auditRoutes } from './audit-routes.mjs';
import { gates, runLighthouse } from './lighthouse.mjs';
import { runAxe } from './axe.mjs';
import { limits } from '../budgets.mjs';

const { out } = await options();
const report = { pass: false, gates: { ...gates, axeViolations: 0, ...limits }, routes: [], pending: [], lighthouse: [], axe: [] };
const save = (name, value) => writeFile(join(out, name + '.json'), JSON.stringify(value, null, 2) + '\n');
try {
  Object.assign(report, await auditRoutes());
  const languages = ['it', 'en'];
  // Run serially so the accessibility browser never competes with a performance trace.
  report.lighthouse = await runLighthouse(report.routes, languages);
  await save('lighthouse', report.lighthouse);
  // An open result of the research takes the place of the tiles, so it is a page of its own for axe.
  const views = [...report.routes, ...resultStates.map(path => ({ path }))];
  report.axe = await runAxe(views, languages);
  await save('axe', report.axe);
  const passed = (rows, pages) => pages.length > 0 && rows.length === pages.length * languages.length * 2 && rows.every(row => row.pass);
  report.pass = passed(report.lighthouse, report.routes) && passed(report.axe, views);
} catch (error) { report.error = error.message; }
await save('audit', report);
console.log(report.pass ? 'PASS' : 'FAIL', 'release audit:', report.routes.map(route => route.path).join(', '), report.error || '');
if (!report.pass) process.exitCode = 1;

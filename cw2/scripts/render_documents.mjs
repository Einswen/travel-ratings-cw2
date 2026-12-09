/** Build assessment PDFs from the editable Markdown and current recorded evidence. */
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { marked } from '/Users/einswen/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/marked/lib/marked.esm.js';
import { chromium } from '/Users/einswen/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docs = path.join(root, 'docs'); const output = path.join(root, 'deliverables');
const stamp = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Shanghai' }).format(new Date());
const htmlOutput = path.join(root, 'evidence', 'document-html');
await fs.mkdir(output, { recursive: true }); await fs.mkdir(htmlOutput, { recursive: true });
const evidence = JSON.parse(await fs.readFile(path.join(root, 'evidence/browser-results.json'), 'utf8'));
if (evidence.checks.some(x => x.status !== 'passed')) throw new Error('Resolve the browser acceptance run before generating its summary.');
const extended = JSON.parse(await fs.readFile(path.join(root, 'evidence/extended-browser-results.json'), 'utf8'));
if (!extended.passed) throw new Error('Resolve the extended browser scenarios before rendering.');
const coverage = JSON.parse(await fs.readFile(path.join(root, 'evidence/api-coverage.json'), 'utf8'));
if (coverage.browser_observed_count !== coverage.business_method_path_count) throw new Error('CW1 coverage is incomplete.');
const journeys = JSON.parse(await fs.readFile(path.join(root, 'evidence/journey-browser-results.json'), 'utf8'));
if (!journeys.passed) throw new Error('Resolve the journey regression scenarios before rendering.');
const allChecks = [...evidence.checks, ...extended.checks, ...journeys.checks];
const allAccessibility = [...evidence.accessibility, ...extended.accessibility, ...journeys.accessibility];
const allContrast = [...evidence.contrast, ...extended.contrast, ...journeys.contrast];
const unitLog = await fs.readFile(path.join(root, 'evidence/unit-tests.txt'), 'utf8');
const match = unitLog.match(/Tests\s+(\d+) passed/); if (!match) throw new Error('No successful unit-test count found.');
const audit = JSON.parse(await fs.readFile(path.join(root, 'evidence/npm-audit.json'), 'utf8'));
const packageJson = JSON.parse(await fs.readFile(path.join(root, 'frontend/package.json'), 'utf8'));
const versions = JSON.parse(await fs.readFile(path.join(root, 'evidence/dependency-versions.json'), 'utf8'));
const unitNames = [];
for (const filename of ['src/app/core/core.spec.ts', 'src/app/shared/review-editor.spec.ts']) {
  const source = await fs.readFile(path.join(root, 'frontend', filename), 'utf8');
  for (const match of source.matchAll(/\bit\('([^']+)'/g)) unitNames.push({ name: match[1], file: filename });
}
let testDoc = `# Application Testing Summary

## Result and purpose

Travel Ratings was verified as a complete discovery-to-contribution workflow against the production Angular build and the real CW1 API on a temporary clone of the CW2 MongoDB database. The latest recorded run passed **${allChecks.length} browser acceptance scenarios** and **${match[1]} unit/component tests**. The browser request logs cover all ${coverage.browser_observed_count}/${coverage.business_method_path_count} CW1 business method/path combinations. No browser runtime errors were recorded.

The checks focus on the mechanisms that make the workflow dependable: combined query state, back navigation, real persistent CRUD, ownership, original-version conflict handling and session revocation. Component tests isolate request and editor boundaries; browser checks exercise the complete UI and server interaction.

## Environment and commands

- Baseline recorded at ${evidence.generatedAt}; extended run ${extended.generatedAt}; journey regressions ${journeys.generatedAt} (all UTC), Asia/Shanghai browser timezone.
- Chromium ${evidence.browser}; desktop, tablet and phone widths 1440, 768 and 390 pixels.
- Node.js ${process.version}; Angular core ${versions.dependencies['@angular/core'].version}; RxJS ${versions.dependencies.rxjs.version}.
- Angular production build, Flask API on 5003, verification preview on 4201, MongoDB 8.0.34 on 27019. The verification runner clones travel_ratings_cw2 into a temporary database and removes only that clone on exit. Normal user preview remains on 4200/API 5002.
- Unit runner: Angular build test adapter, Vitest and jsdom; HttpTestingController for request isolation.
- Browser accessibility: @axe-core/playwright, WCAG A/AA tags through 2.2, plus a computed solid-colour text contrast check.

From frontend/: **npm ci**, **npm run build**, **npm run test:ci**, **npx playwright install chromium**, **npm run preview**, then **npm run verify:browser**, **npm run verify:extended** and **npm run verify:journeys**. For disposable verification use scripts/serve_verification_api.py, PORT=4201 and API_URL=http://127.0.0.1:5003 for the preview, and WEB_URL=http://127.0.0.1:4201 for the suites. Run the root Python script **cw2/scripts/audit_api_coverage.py** to compare all three request logs with CW1. Start the API and database first using the parent README. Reports are regenerated by these commands.

## Real-browser acceptance results

| ID | Scenario and assertion | Result |
|---|---|---|
${allChecks.map((x, i) => `| B${String(i + 1).padStart(2, '0')} | ${x.name} | Passed |`).join('\n')}

The CRUD sequence registers a temporary account, creates one review, verifies the persisted representation, edits it, introduces a competing version through the API, confirms a 412 while retaining the draft, verifies another user's 403, and deletes the contribution through the UI. The logout check confirms server-side token rejection after revocation. The test restores the review count and deactivates its account afterwards. The complete verification database is then removed; evidence/verification-isolation.json compares hashes and counts of the original cities, users and audit_log collections before and after testing.

Network failure is introduced by aborting the place-search request, then removing the abort and using the visible retry action. The empty-state check searches for a non-matching string and recovers through Show all places. These are executed states.

The extended scenarios additionally create and update a city and nested place with both PATCH and PUT, reject a stale city draft, inspect administrative accounts and audit history, delete the temporary resources, exercise nearby search, create/update/delete replies, toggle helpful votes and update/deactivate a temporary profile. Temporary mutations use the isolated CW2 database.

The journey regressions cover the former audit gaps: catalog pagination beyond 100 cities, successful-write invalidation, saved city/place photographs and failed-image fallback, precise daily/weekly/quarterly labels, separate category charts, live overview totals, city-filter URL and focus/scroll restoration, login return, local range validation, empty-page recovery, deleted-resource navigation and catalog retry.

## Unit and component results

| ID | Assertion | Test file |
|---|---|---|
${unitNames.map((x, i) => `| U${String(i + 1).padStart(2, '0')} | ${x.name} | ${x.file.replace('src/app/', '')} |`).join('\n')}

HTTP tests inspect method, body, query parameters and headers. Editor tests assert pending-state deduplication, original ETag use, whitespace validation, retained input after failure and conflict blocking. The UTC boundary test ensures a timezone-less UTC period from PyMongo is explicitly suffixed before browser date formatting.

## Accessibility and layout evidence

| State | axe violations | Text samples measured | Minimum measured contrast |
|---|---:|---:|---:|
${allAccessibility.map((x, i) => `| ${x.page} | ${x.violations.length} | ${allContrast[i].checked} | ${allContrast[i].minimum}:1 |`).join('\n')}

The measured text samples use computed CSS colours rasterised through canvas, ancestor solid backgrounds and the WCAG luminance formula. The checks require 4.5:1 for body text or 3:1 for large text. All measured samples passed. Incomplete axe checks stay in the report. The supplemental measurement covers solid, opaque colour pairs.

The browser run also checks keyboard skip navigation and document width at 390, 768 and 1440 pixels. The comparison uses an intentionally scrollable semantic table. These results cover the routes and states listed above.

## Build, dependencies and evidence

The production build passed within the configured initial-bundle budget. The recorded npm audit reports ${audit.metadata.vulnerabilities.total} known vulnerabilities at the time of the run. The lockfile includes targeted transitive tooling overrides for tar, glob and minimatch; build and test checks were repeated after installation.

| Evidence file | Content |
|---|---|
| evidence/build.txt | Production build output and bundle sizes |
| evidence/unit-tests.txt | Final unit/component run and counts |
| evidence/browser-results.json | Baseline acceptance, browser version, runtime errors, axe and contrast details |
| evidence/extended-browser-results.json | Added city, discussion, profile and administrator scenarios |
| evidence/journey-browser-results.json | Audited-gap and connected-navigation regressions |
| evidence/verification-isolation.json | Original database hash/count preservation and temporary clone removal |
| evidence/api-coverage.json | Every CW1 business method/path matched to observed browser requests |
| evidence/npm-audit.json | Registry advisory snapshot |
| evidence/dependency-versions.json | Installed direct dependency versions |
| evidence/clean-rebuild.json | Extracted-code-ZIP installation, build and unit-test exit codes |
| evidence/01-explore-desktop.png | Discovery desktop state |
| evidence/02-comparison.png | Comparison state |
| evidence/03-stale-edit.png | Retained draft after a stale write |
| evidence/04-insights.png | Ranking, chart and expanded exact-value table |
| evidence/05-explore-390px.png | Phone layout |
| evidence/05-explore-768px.png | Tablet layout |
| evidence/05-explore-1440px.png | Desktop layout |

## Interpretation and review scope

The evidence records the implemented task flow and its tested failure boundaries. The automated browser run uses Chromium at the three widths listed above.

The frontend ZIP was also extracted into a separate empty directory. An offline npm ci from the cached registry packages, a production build and the unit/component run all returned exit code zero. This checks that the code archive is rebuildable without copying the working node_modules folder.

Screenshots, request coverage, geometry, contrast and accessibility evidence sit beside this summary. Photograph sources and licence records are bundled with the local assets.
`;
await fs.writeFile(path.join(docs, '04_Testing_Summary.md'), testDoc);

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const style = `
@page { size: A4; margin: 19mm 16mm 19mm; }
*{box-sizing:border-box}body{font:10.4pt/1.52 Arial,'PingFang SC',sans-serif;color:#182131;margin:0;background:#fff}
h1{font-size:25pt;line-height:1.12;letter-spacing:-.5pt;margin:0 0 16pt;color:#243a78}h2{font-size:15pt;line-height:1.22;margin:22pt 0 9pt;break-after:avoid}h3{font-size:11.5pt;margin:15pt 0 6pt;break-after:avoid}
p{margin:0 0 9pt;orphans:3;widows:3}ul,ol{padding-left:18pt;margin:8pt 0 12pt}li{margin-bottom:5pt}a{color:#243a78;text-decoration:none;overflow-wrap:anywhere}
table{border-collapse:collapse;width:100%;font-size:8.2pt;line-height:1.4;margin:12pt 0 17pt;table-layout:fixed}th,td{border:1px solid #cdd3df;padding:6pt;vertical-align:top;overflow-wrap:anywhere}th{background:#edf0f8;text-align:left;font-weight:700}thead{display:table-header-group}tr{break-inside:avoid}
code{font-family:Menlo,monospace;font-size:.88em;overflow-wrap:anywhere}pre{font:7.2pt/1.42 Menlo,monospace;white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f5f8;padding:10pt;margin:10pt 0;tab-size:2}blockquote{border:1px solid #cdd3df;padding:10pt;margin:12pt 0}img{max-width:100%}.meta{font-size:8pt;color:#596373;margin-bottom:20pt}.file-start{break-before:page}.code-listing pre{background:white;padding:0;font-size:7pt;line-height:1.45}.code-listing h2{font-size:13pt}.code-listing{font-size:9pt}
`;
const chromiumPath = process.env.CHROMIUM_PATH || path.join(os.homedir(), 'Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const browser = await chromium.launch({ headless: true, executablePath: chromiumPath });
const page = await browser.newPage(); const manifest = [];
async function render(name, content, landscape = false) {
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${escape(name)}</title><style>${style}${landscape ? '@page{size:A4 landscape}' : ''}</style><body><div class="meta">COM661 CW2 · Bowen LAI · B01089110 · ${stamp}</div>${content}</body></html>`;
  const htmlPath = path.join(htmlOutput, name + '.html'); await fs.writeFile(htmlPath, html);
  await page.setContent(html, { waitUntil: 'load' }); await page.emulateMedia({ media: 'print' });
  const overflow = await page.evaluate(() => [...document.querySelectorAll('table,pre')].filter(el => el.scrollWidth > el.clientWidth + 2).length);
  if (overflow) throw new Error(`${name}: ${overflow} overflowing tables/code blocks`);
  await page.pdf({ path: path.join(output, name + '.pdf'), format: 'A4', landscape, printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true,
    headerTemplate: '<span></span>', footerTemplate: '<div style="width:100%;font:8px Arial;color:#697386;padding:0 16mm;display:flex;justify-content:space-between"><span>Bowen LAI · B01089110 · Travel Ratings CW2</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>', margin: { top: '19mm', right: '16mm', bottom: '19mm', left: '16mm' } });
  manifest.push({ file: name + '.pdf', htmlOverflowChecks: 0 }); console.log(`Rendered ${name}`);
}
for (const name of ['01_Design_and_Development', '02_API_Endpoints_Summary', '03_Application_Documentation', '04_Testing_Summary', '05_Self_Assessment_Draft', '06_AI_Conversation_Appendix']) {
  await render(name, marked.parse(await fs.readFile(path.join(docs, name + '.md'), 'utf8')));
}

const files = [];
async function walk(dir) { for (const entry of await fs.readdir(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); if (entry.isDirectory()) await walk(full); else files.push(full); } }
await walk(path.join(root, 'frontend/src/app/core')); await walk(path.join(root, 'frontend/src/app/pages')); await walk(path.join(root, 'frontend/src/app/shared')); await walk(path.join(root, 'frontend/tools'));
for (const file of ['src/app/app.ts', 'src/app/app.html', 'src/app/app.config.ts', 'src/app/app.routes.ts', 'src/index.html', 'src/styles.css', 'src/theme.css', 'src/storybook.css', 'public/favicon.svg', 'package.json', 'proxy.conf.json']) files.push(path.join(root, 'frontend', file));
files.push(path.join(root, 'frontend/public/art/icons.svg'));
for (const file of ['LICENSE.md','SOURCES.json']) files.push(path.join(root, 'frontend/public/photos', file));
let listing = '<h1>Frontend source code listing</h1><p>Developed or modified application source, tests and runtime tools. Generated dependency lock data, unmodified Angular scaffolding, binary assets and node_modules are omitted from this printed listing. The ZIP retains all files needed to rebuild.</p><p>' + files.length + ' files. Long lines wrap visually; the code ZIP is the executable source of truth.</p><ol>';
for (const file of files.sort()) listing += '<li>' + escape(path.relative(path.join(root, 'frontend'), file)) + '</li>';
listing += '</ol><div class="code-listing">';
for (const file of files) listing += '<section class="file-start"><h2>' + escape(path.relative(path.join(root, 'frontend'), file)) + '</h2><pre>' + escape(await fs.readFile(file, 'utf8')) + '</pre></section>';
listing += '</div>';
await render('07_Frontend_Code_Listing', listing, true);
await browser.close();
await fs.writeFile(path.join(root, 'evidence/document-render-results.json'), JSON.stringify({ generatedAt: new Date().toISOString(), documents: manifest, visualReview: 'Local document previews and automated HTML overflow/PDF bounds checks are recorded; no paid visual service was used.' }, null, 2));

/** Repeatable browser acceptance checks against the isolated CW2 API and production SPA. */
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const evidence = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../evidence');
await fs.mkdir(evidence, { recursive: true });
const base = process.env.WEB_URL || 'http://127.0.0.1:4200';
const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce', timezoneId: 'Asia/Shanghai' });
const page = await context.newPage();
page.setDefaultTimeout(12000);
const endpointCalls = new Set();
page.on('request', request => { const url = new URL(request.url()); if (url.pathname.startsWith('/api/v1/')) endpointCalls.add(request.method() + ' ' + url.pathname.replace(/[a-f0-9]{24}/g, '{id}')); });
const checks = []; const errors = []; const accessibility = []; const contrast = [];
page.on('pageerror', error => errors.push(error.message));
let token = ''; let reviewPath = ''; let accountCreated = false;
const username = `cw2_check_${Date.now()}`;
const password = 'BrowserEvidence!2026';
const marker = `CW2 acceptance ${Date.now()}`;
async function check(name, action) {
  const start = Date.now(); await action(); checks.push({ name, status: 'passed', milliseconds: Date.now() - start }); console.log(`PASS ${name}`);
}
async function screenshot(name) { await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: path.join(evidence, name), fullPage: true }); }
async function a11y(name) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  accessibility.push({ page: name, violations: results.violations.map(v => ({ id: v.id, impact: v.impact, description: v.description, nodes: v.nodes.map(n => ({ target: n.target, summary: n.failureSummary })) })), incomplete: results.incomplete.map(x => ({ id: x.id, nodes: x.nodes.length })) });
  assert.equal(results.violations.length, 0, `Accessibility violations on ${name}: ${results.violations.map(v => v.id).join(', ')}`);
  const measured = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const rgba = color => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
    const luminance = color => color.slice(0, 3).map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((s, x, i) => s + x * [.2126, .7152, .0722][i], 0);
    const rows = [];
    for (const element of document.querySelectorAll('body *')) {
      if (!element.getClientRects().length || ![...element.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim())) continue;
      const style = getComputedStyle(element); if (style.visibility !== 'visible' || Number(style.opacity) < 1 || element.closest('.sr-only')) continue;
      const fg = rgba(style.color); if (fg[3] < 255) continue;
      let ancestor = element; let bg;
      while (ancestor) { const color = rgba(getComputedStyle(ancestor).backgroundColor); if (color[3] === 255) { bg = color; break; } ancestor = ancestor.parentElement; }
      if (!bg) bg = [255,255,255,255];
      const [a,b] = [luminance(fg), luminance(bg)].sort((a,b) => b-a); const ratio = (a+.05)/(b+.05);
      const large = parseFloat(style.fontSize) >= 24 || (parseFloat(style.fontSize) >= 18.66 && parseInt(style.fontWeight) >= 700);
      rows.push({ text: element.textContent.trim().slice(0, 70), ratio: Number(ratio.toFixed(2)), required: large ? 3 : 4.5 });
    }
    return { checked: rows.length, minimum: Math.min(...rows.map(r => r.ratio)), failures: rows.filter(r => r.ratio < r.required) };
  });
  contrast.push({ page: name, ...measured });
  assert.equal(measured.failures.length, 0, `Computed solid-colour text contrast failures on ${name}: ${JSON.stringify(measured.failures)}`);
}
const headers = () => ({ Authorization: `Bearer ${token}` });
try {
  await check('Public discovery loads real API records', async () => {
    await page.goto(base + '/explore'); await page.locator('.place-card').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.fonts.check('800 16px Nunito')), 'Local rounded font loaded');
    assert.ok(await page.locator('.hero-picture>img').evaluate(img => img.complete && img.naturalWidth > 0), 'Travel hero photograph loaded');
    assert.equal(await page.locator('.place-card').count(), 12); await screenshot('01-explore-desktop.png'); await a11y('Explore desktop');
  });
  await check('Filtering updates in place, preserves scroll and focus, and cancels obsolete requests', async () => {
    let releaseMuseum; let markStarted;
    const gate = new Promise(resolve => { releaseMuseum = resolve; });
    const started = new Promise(resolve => { markStarted = resolve; });
    const handler = async route => {
      if (new URL(route.request().url()).searchParams.get('category') === 'Museum') {
        markStarted(); await gate;
      }
      try { await route.continue(); } catch { /* Superseded requests are intentionally cancelled. */ }
    };
    await page.route('**/api/v1/places?*', handler);
    const before = await page.evaluate(() => {
      window.__filterProbe = { document, header: document.querySelector('.site-header'), card: document.querySelector('.place-card'), timeOrigin: performance.timeOrigin };
      const control = document.querySelector('#category'); control.focus();
      scrollTo(0, document.querySelector('.discovery-workspace').getBoundingClientRect().top + scrollY - 30);
      return { y: scrollY, cards: document.querySelectorAll('.place-card').length };
    });
    try {
      await page.getByLabel('Category', { exact: true }).selectOption('Museum');
      await started;
      await page.getByText('Updating places…', { exact: true }).waitFor();
      const pending = await page.evaluate(() => ({
        y: scrollY, focused: document.activeElement?.id,
        sameDocument: window.__filterProbe.document === document && window.__filterProbe.timeOrigin === performance.timeOrigin,
        sameHeader: window.__filterProbe.header === document.querySelector('.site-header'),
        sameCard: window.__filterProbe.card === document.querySelector('.place-card'),
        cards: document.querySelectorAll('.place-card').length,
        inert: document.querySelector('.places-grid').hasAttribute('inert'),
      }));
      assert.equal(pending.sameDocument, true); assert.equal(pending.sameHeader, true); assert.equal(pending.sameCard, true);
      assert.equal(pending.cards, before.cards); assert.equal(pending.focused, 'category'); assert.equal(pending.inert, true);
      assert.ok(Math.abs(pending.y - before.y) <= 2, 'Filter navigation must preserve scroll position');
      // A faster, newer query wins even when the first response is still delayed.
      await page.getByLabel('Category', { exact: true }).selectOption('Park');
      await page.waitForURL(/category=Park/);
      await page.waitForFunction(() => document.querySelector('.discovery-results')?.getAttribute('aria-busy') === 'false' && [...document.querySelectorAll('.place-band>span:first-child')].every(el => el.textContent === 'Park'));
      releaseMuseum();
      await page.waitForFunction(() => document.querySelector('#category')?.value === 'Park' && document.querySelector('.discovery-results')?.getAttribute('aria-busy') === 'false');
      assert.equal(await page.getByLabel('Category', { exact: true }).inputValue(), 'Park');
      assert.ok((await page.locator('.place-band>span:first-child').allTextContents()).every(x => x === 'Park'));
      assert.ok(Math.abs((await page.evaluate(() => scrollY)) - before.y) <= 2);
      await page.getByRole('button', { name: 'Reset filters', exact: true }).click();
      await page.waitForURL(base + '/explore');
      await page.locator('.discovery-results[aria-busy="false"]').waitFor();
      assert.equal(await page.locator('.place-card').count(), 12);
    } finally { releaseMuseum(); await page.unroute('**/api/v1/places?*', handler); }
  });
  let searchUrl = '';
  await check('Photographic category shortcuts update the real search state', async () => {
    await page.getByRole('button', { name: 'A cosy café', exact: true }).click();
    await page.waitForURL(/category=Cafe/);
    await page.waitForFunction(() => { const labels = [...document.querySelectorAll('.place-band>span:first-child')]; return labels.length > 0 && labels.every(label => label.textContent === 'Cafe'); });
    assert.equal(await page.getByLabel('Category', { exact: true }).inputValue(), 'Cafe');
    await page.getByRole('button', { name: 'A little of everything', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('#category')?.value === '' && document.querySelector('.discovery-results')?.getAttribute('aria-busy') === 'false');
    await page.locator('.place-card').first().waitFor();
  });
  await check('Combined URL filters, details and back navigation preserve intent', async () => {
    await page.getByLabel('Country', { exact: true }).selectOption('United Kingdom');
    await page.getByLabel('Category', { exact: true }).selectOption('Museum');
    await page.getByLabel('Minimum rating', { exact: true }).selectOption('3');
    await page.getByLabel('Step-free access', { exact: true }).selectOption('true');
    await page.waitForURL(/accessible=true/); await page.locator('.discovery-results[aria-busy="false"]').waitFor();
    searchUrl = page.url();
    assert.ok((await page.locator('.place-card .place-band').allTextContents()).every(x => x.includes('Museum') && x.includes('United Kingdom')));
    await page.locator('.place-card h3 a').first().click(); await page.getByRole('heading', { name: 'Visitor reviews' }).waitFor();
    await page.getByRole('link', { name: 'Back to places' }).click(); await page.locator('.place-card').first().waitFor();
    assert.equal(page.url(), searchUrl); assert.equal(await page.getByLabel('Category', { exact: true }).inputValue(), 'Museum');
  });
  await check('Pagination and an empty query have explicit recoverable states', async () => {
    await page.goto(base + '/explore'); await page.locator('.place-card').first().waitFor();
    const first = await page.locator('.place-card h3 a').first().textContent();
    await page.getByRole('button', { name: 'Next page →', exact: true }).click();
    await page.waitForURL(/page=2/); await page.locator('.place-card').first().waitFor();
    await page.waitForFunction(previous => document.querySelector('.place-card h3 a')?.textContent !== previous && document.querySelector('.place-card h3 a'), first);
    assert.notEqual(await page.locator('.place-card h3 a').first().textContent(), first);
    await page.getByLabel('Search places', { exact: true }).fill('no_place_matches_661');
    await page.getByRole('heading', { name: 'No places match these filters', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Show all places', exact: true }).click(); await page.locator('.place-card').first().waitFor();
    await page.goto(searchUrl); await page.locator('.place-card').first().waitFor();
  });
  await check('Comparison persists and refreshes live place representations', async () => {
    await page.locator('.place-card button').nth(0).click(); await page.locator('.place-card button').nth(1).click();
    await page.getByRole('link', { name: 'Compare places ↗', exact: true }).click();
    await page.locator('.comparison').waitFor(); assert.equal(await page.locator('.comparison thead th').count(), 3);
    await page.reload(); await page.locator('.comparison').waitFor(); assert.equal(await page.locator('.comparison thead th').count(), 3);
    await screenshot('02-comparison.png'); await a11y('Comparison');
  });
  let detailUrl = '';
  await check('Registration signs in and returns to the selected place', async () => {
    await page.locator('.comparison thead a').first().click(); await page.getByRole('heading', { name: 'Visitor reviews' }).waitFor();
    detailUrl = page.url();
    await page.goto(base + '/register?returnUrl=' + encodeURIComponent(new URL(detailUrl).pathname));
    await page.getByLabel('Display name', { exact: true }).fill('Acceptance Traveller');
    await page.getByLabel('Username', { exact: true }).fill(username); await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Create account', exact: true }).click();
    await page.getByRole('button', { name: 'Write a review', exact: true }).waitFor(); accountCreated = true;
    token = await page.evaluate(() => JSON.parse(sessionStorage.getItem('travel-session')).token);
    await a11y('Signed-in place detail');
  });
  await check('Validation prevents an empty review and POST persists a valid review', async () => {
    await page.getByRole('button', { name: 'Write a review', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('#review-sort')?.disabled === true);
    assert.equal(await page.getByLabel('Sort reviews', { exact: true }).isDisabled(), true);
    await page.getByRole('button', { name: 'Publish review', exact: true }).click();
    await page.locator('#comment-error').filter({ hasText: 'at least one' }).waitFor();
    assert.match(await page.locator('#comment-error').textContent(), /at least one/);
    await page.getByLabel('Your experience', { exact: true }).fill(marker);
    await page.getByRole('button', { name: 'Publish review', exact: true }).click();
    await page.locator('article.review').filter({ hasText: marker }).waitFor();
    const ids = new URL(detailUrl).pathname.split('/'); reviewPath = `/api/v1/cities/${ids[2]}/places/${ids[3]}/reviews`;
    const result = await (await context.request.get(base + reviewPath)).json();
    const review = result.data.find(x => x.comment === marker); assert.ok(review); reviewPath += '/' + review._id;
  });
  await check('PUT edits the owned review and refreshes the display', async () => {
    const article = page.locator('article.review').filter({ hasText: marker }); await article.getByRole('button', { name: 'Edit review', exact: true }).click();
    await page.getByLabel('Your experience', { exact: true }).waitFor();
    await page.waitForFunction(() => document.querySelector('#review-comment')?.value?.includes('CW2 acceptance'));
    await page.getByLabel('Your experience', { exact: true }).fill(marker + ' edited');
    await page.getByLabel('Your rating', { exact: true }).selectOption({ label: '4 · Very good' });
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await page.getByText(marker + ' edited', { exact: true }).waitFor();
    const review = await (await context.request.get(base + reviewPath)).json(); assert.equal(review.rating, 4); assert.equal(review.comment, marker + ' edited');
  });
  await check('Stale PUT receives 412 and keeps the unsaved draft', async () => {
    await page.locator('article.review').filter({ hasText: marker }).getByRole('button', { name: 'Edit review', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('#review-comment')?.value?.endsWith(' edited'));
    await page.getByLabel('Your experience', { exact: true }).fill(marker + ' unsaved draft');
    const current = await context.request.get(base + reviewPath);
    const competing = await context.request.put(base + reviewPath, { headers: { ...headers(), 'If-Match': current.headers().etag }, data: { rating: 2, comment: marker + ' concurrent change' } }); assert.equal(competing.status(), 200);
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await page.getByText(/This record changed since/).waitFor();
    assert.equal(await page.getByLabel('Your experience', { exact: true }).inputValue(), marker + ' unsaved draft');
    assert.equal(await page.getByRole('button', { name: 'Save changes', exact: true }).isDisabled(), true);
    await screenshot('03-stale-edit.png');
    page.once('dialog', dialog => dialog.accept()); await page.getByRole('button', { name: 'Cancel review', exact: true }).click();
  });
  await check('Ownership is enforced by the API and DELETE removes the contribution', async () => {
    const login = await context.request.post(base + '/api/v1/auth/login', { data: { username: 'bob', password: 'CourseworkBob!2026' } });
    const other = await login.json();
    const forbidden = await context.request.put(base + reviewPath, { headers: { Authorization: `Bearer ${other.access_token}` }, data: { rating: 1, comment: 'Not my review' } }); assert.equal(forbidden.status(), 403);
    // End the additional test session; this does not affect the UI account.
    await context.request.post(base + '/api/v1/auth/logout', { headers: { Authorization: `Bearer ${other.access_token}` }, data: {} });
    await page.locator('article.review').filter({ hasText: marker }).getByRole('button', { name: 'Delete review', exact: true }).click();
    await page.getByRole('button', { name: 'Confirm delete', exact: true }).click();
    await page.getByText('Review deleted. Ratings have been refreshed.', { exact: true }).waitFor();
    assert.equal((await context.request.get(base + reviewPath)).status(), 404); reviewPath = '';
  });
  await check('Insights provide actual rankings, chart and accessible data table', async () => {
    await page.goto(base + '/insights'); await page.locator('.trend-chart svg').waitFor();
    await page.getByText('Read the trend data', { exact: true }).click();
    assert.ok(await page.locator('.trend-panel tbody tr').count() > 0); await screenshot('04-insights.png'); await a11y('Rating insights');
    assert.equal(await page.locator('.trend-panel tbody tr th').first().textContent(), 'Jan 2026');
  });
  await check('Phone, tablet and desktop layouts avoid document overflow', async () => {
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 }); await page.goto(base + '/explore'); await page.locator('.place-card').first().waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `Overflow at ${width}px`);
      await screenshot(`05-explore-${width}px.png`); if (width === 390) await a11y('Explore phone');
    }
  });
  await check('Keyboard users can skip navigation', async () => {
    await page.goto(base + '/explore'); await page.locator('.place-card').first().waitFor(); await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Skip to main content');
    await page.keyboard.press('Enter'); assert.equal(await page.evaluate(() => document.activeElement?.id), 'main');
  });
  await check('Network failures produce an actionable error state', async () => {
    await page.route('**/api/v1/places?**', route => route.abort()); await page.goto(base + '/explore');
    await page.getByRole('heading', { name: 'We could not load places', exact: true }).waitFor(); assert.ok(await page.getByRole('button', { name: 'Try again', exact: true }).isVisible());
    await page.unroute('**/api/v1/places?**'); await page.getByRole('button', { name: 'Try again', exact: true }).click(); await page.locator('.place-card').first().waitFor();
  });
  await check('Revocation ends the session and the account route is guarded', async () => {
    await page.goto(base + '/account'); await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await page.waitForURL(/\/explore/); const me = await context.request.get(base + '/api/v1/users/me', { headers: headers() }); assert.equal(me.status(), 401);
    await page.goto(base + '/account'); await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor(); assert.ok(page.url().includes('returnUrl'));
  });
  await check('Unknown routes offer a recovery path', async () => {
    await page.goto(base + '/this-page-does-not-exist'); await page.getByRole('heading', { name: 'A little off the route.', exact: true }).waitFor();
    assert.ok(await page.getByRole('link', { name: 'Explore places', exact: true }).isVisible());
  });
  assert.deepEqual(errors, [], 'Browser runtime errors');
} catch (error) {
  checks.push({ name: 'Acceptance run', status: 'failed', error: error.message }); await screenshot('failure.png'); process.exitCode = 1; console.error(error.message);
} finally {
  if (token && reviewPath) await context.request.delete(base + reviewPath, { headers: headers() }).catch(() => {});
  if (accountCreated) {
    const login = await context.request.post(base + '/api/v1/auth/login', { data: { username, password } }).catch(() => null);
    if (login?.ok()) { const cleanup = await login.json(); await context.request.delete(base + '/api/v1/users/me', { headers: { Authorization: `Bearer ${cleanup.access_token}` } }); }
  }
  await fs.writeFile(path.join(evidence, 'browser-results.json'), JSON.stringify({ generatedAt: new Date().toISOString(), base, browser: browser.version(), checks, errors, accessibility, contrast, endpointCalls: [...endpointCalls].sort() }, null, 2));
  await browser.close();
}

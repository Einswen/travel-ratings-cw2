/** Regressions for the audited gaps and connected traveller journeys. Use a disposable API clone. */
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const evidence=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../evidence');
const base=process.env.WEB_URL||'http://127.0.0.1:4201';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});const page=await context.newPage();page.setDefaultTimeout(15000);page.on('dialog',d=>d.accept());
const checks=[],errors=[],accessibility=[],contrast=[];const endpointCalls=new Set();page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{const u=new URL(r.url());if(u.pathname.startsWith('/api/v1/'))endpointCalls.add(r.method()+' '+u.pathname.replace(/[a-f0-9]{24}/g,'{id}'));});
const stamp=Date.now(),cityName=`AAA Fresh Journey ${stamp}`,countryName=`Journeyland ${stamp}`,category=`Botanical ${stamp}`,placeName=`Saved Photo Garden ${stamp}`;
let token='',cityId='',placeId='',cityUrl='',detailUrl='',extraCity='';
const auth=()=>({Authorization:'Bearer '+token});
async function check(name,fn){const t=Date.now();await fn();checks.push({name,status:'passed',milliseconds:Date.now()-t});console.log('PASS '+name);}
async function waitPlaces(){await page.locator('.discovery-results[aria-busy="false"]').waitFor();}
async function saveMessage(text){await page.getByText(text,{exact:true}).waitFor();await page.locator('.destination-editor').waitFor({state:'hidden'});}
async function screenshot(name){await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:path.join(evidence,name),fullPage:true});}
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

try{
 await page.goto(base+'/sign-in');await page.getByLabel('Username',{exact:true}).fill('admin');await page.getByLabel('Password',{exact:true}).fill('CourseworkAdmin!2026');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.waitForURL(/\/explore/);await waitPlaces();token=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('travel-session')).token);
 await check('A new city invalidates the catalog and cities beyond page one stay selectable',async()=>{
  await page.getByRole('link',{name:'Destination desk',exact:true}).click();await page.getByRole('button',{name:'Add city',exact:true}).click();await page.getByLabel('City name',{exact:true}).fill(cityName);await page.getByLabel('Country',{exact:true}).fill(countryName);await page.getByLabel('Photo URL (optional)',{exact:true}).fill(base+'/photos/journey.jpg');await page.getByRole('button',{name:'Save city',exact:true}).click();await saveMessage('City saved.');
  const found=await(await context.request.get(base+'/api/v1/cities?name='+encodeURIComponent(cityName))).json();cityId=found.data[0]._id;
  await page.getByRole('link',{name:'Explore',exact:true}).click();await waitPlaces();await page.locator('#country option').filter({hasText:countryName}).waitFor({state:'attached'});
  await page.getByRole('link',{name:'Rating insights',exact:true}).click();await page.locator('#insight-city option').filter({hasText:cityName}).waitFor({state:'attached'});await page.locator('#insight-city option').filter({hasText:'Zurich'}).waitFor({state:'attached'});
  const first=await(await context.request.get(base+'/api/v1/cities?page_size=100')).json();assert.equal(await page.locator('#insight-city option').count(),first.total+1);assert.ok(first.total>100);
 });
 await check('Saved place and city photographs render publicly and new categories appear immediately',async()=>{
  await page.getByRole('link',{name:'Destination desk',exact:true}).click();await page.getByRole('button',{name:cityName+' '+countryName,exact:true}).click();await page.getByRole('button',{name:'Add place',exact:true}).click();await page.getByLabel('Place name',{exact:true}).fill(placeName);await page.getByLabel('Place category',{exact:true}).fill(category);await page.getByLabel('Street address',{exact:true}).fill('1 Garden Path');await page.getByLabel('Description',{exact:true}).fill('An inviting garden for a quiet afternoon.');await page.getByLabel('Photo URL (optional)',{exact:true}).fill(base+'/photos/cafe.jpg');await page.getByRole('button',{name:'Save place',exact:true}).click();await saveMessage('Place saved.');
  const places=await(await context.request.get(base+`/api/v1/cities/${cityId}/places`)).json();placeId=places.data[0]._id;
  await page.getByRole('link',{name:'Explore',exact:true}).click();await waitPlaces();await page.getByLabel('Country',{exact:true}).selectOption(countryName);await waitPlaces();const card=page.locator('.place-card').filter({hasText:placeName});await card.waitFor();assert.equal(await card.locator('img').getAttribute('src'),base+'/photos/cafe.jpg');await page.locator('#category option').filter({hasText:category}).waitFor({state:'attached'});
  await card.locator('h3 a').click();await page.locator('.detail-photo').waitFor();assert.equal(await page.locator('.detail-photo').getAttribute('src'),base+'/photos/cafe.jpg');await page.getByRole('heading',{name:'Visitor reviews',exact:true}).waitFor();
  await page.goto(base+'/cities?name='+encodeURIComponent(cityName));const cityCard=page.locator('.city-card').filter({hasText:cityName});await cityCard.waitFor();assert.equal(await cityCard.locator('img').getAttribute('src'),base+'/photos/journey.jpg');
 });
 await check('City filters, detail navigation and sign-in return preserve the complete journey',async()=>{
  for(let i=0;i<13;i++){const response=await context.request.post(base+`/api/v1/cities/${cityId}/places`,{headers:auth(),data:{name:`Extra Garden ${String(i).padStart(2,'0')}`,category:'Park',address:'2 Garden Path',description:'An extra garden for pagination.',accessible:true,price_level:0}});assert.equal(response.status(),201);}
  await page.locator('.city-card h3 a').click();await waitPlaces();await page.getByLabel('Search places',{exact:true}).fill('Extra Garden');await page.waitForURL(/q=Extra/);await waitPlaces();await page.getByLabel('Category',{exact:true}).selectOption('Park');await page.getByLabel('Step-free access',{exact:true}).selectOption('true');await page.waitForURL(/accessible=true/);await waitPlaces();await page.getByRole('button',{name:'Next places',exact:true}).click();await page.waitForURL(/page=2/);await waitPlaces();await page.waitForFunction(()=>document.querySelectorAll('.place-card').length===1);assert.equal(await page.locator('.place-card').count(),1);cityUrl=page.url();
  await page.locator('.place-card h3 a').scrollIntoViewIfNeeded();const listY=await page.evaluate(()=>scrollY);await page.locator('.place-card h3 a').click();await page.getByRole('heading',{name:'Visitor reviews',exact:true}).waitFor();detailUrl=page.url();await page.getByRole('link',{name:'← Back to city places',exact:true}).click();await waitPlaces();assert.equal(page.url(),cityUrl);await page.waitForFunction(y=>Math.abs(scrollY-y)<3 && document.activeElement?.closest('.place-card h3'),listY);assert.equal(await page.getByLabel('Search places',{exact:true}).inputValue(),'Extra Garden');
  await page.locator('.place-card h3 a').click();await page.getByRole('heading',{name:'Visitor reviews',exact:true}).waitFor();await page.locator('.account-link').click();await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.goto(detailUrl);await page.getByRole('link',{name:'Sign in to review',exact:true}).click();await page.getByLabel('Username',{exact:true}).fill('bob');await page.getByLabel('Password',{exact:true}).fill('CourseworkBob!2026');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByRole('button',{name:'Write a review',exact:true}).waitFor();assert.equal(page.url(),detailUrl);await page.getByRole('link',{name:'← Back to city places',exact:true}).click();await waitPlaces();assert.equal(page.url(),cityUrl);await page.getByRole('link',{name:'← Back to cities',exact:true}).click();await page.locator('.city-card').waitFor();assert.ok(new URL(page.url()).searchParams.get('name')===cityName);
 });
 await check('City filtering rejects inverted ratings locally and recovers without clearing context',async()=>{
  await page.goto(cityUrl);await waitPlaces();let invalidRequests=0;const listener=request=>{if(request.url().includes(`/cities/${cityId}/places`)&&new URL(request.url()).searchParams.get('min_rating')==='5'&&new URL(request.url()).searchParams.get('max_rating')==='2')invalidRequests++;};page.on('request',listener);
  await page.getByLabel('Minimum rating',{exact:true}).selectOption('5');await page.getByLabel('Maximum rating',{exact:true}).selectOption('2');await page.getByRole('alert').filter({hasText:'Minimum rating must not exceed'}).first().waitFor();assert.equal(invalidRequests,0);await page.getByLabel('Maximum rating',{exact:true}).selectOption('');await waitPlaces();page.off('request',listener);await page.getByRole('button',{name:'Reset city filters',exact:true}).click();await page.waitForURL(url=>!url.searchParams.has('min_rating')&&!url.searchParams.has('q'));await waitPlaces();await page.waitForFunction(()=>document.querySelectorAll('.place-card').length===12);assert.equal(await page.locator('.place-card').count(),12);
 });
 await check('A failed saved image falls back to a real local travel photograph',async()=>{
  const session=await context.request.post(base+'/api/v1/auth/login',{data:{username:'admin',password:'CourseworkAdmin!2026'}});token=(await session.json()).access_token;
  const latest=await context.request.get(base+`/api/v1/cities/${cityId}/places/${placeId}`);const r=await context.request.patch(base+`/api/v1/cities/${cityId}/places/${placeId}`,{headers:{...auth(),'If-Match':latest.headers().etag},data:{image_url:base+'/missing-photo.jpg'}});assert.equal(r.status(),200);
  await page.goto(base+`/places/${cityId}/${placeId}`);await page.waitForFunction(()=>document.querySelector('.detail-photo')?.getAttribute('src')==='/photos/attraction.jpg');assert.ok(await page.locator('.detail-photo').evaluate(img=>img.complete&&img.naturalWidth>0));
 });
 await check('Daily, weekly and quarterly trends expose precise periods and all-category series stay separate',async()=>{
  await page.goto(base+'/insights');await page.locator('.trend-chart circle').first().waitFor();
  await page.getByLabel('Trend interval',{exact:true}).selectOption('day');await page.waitForURL(/interval=day/);await page.waitForFunction(()=>document.querySelectorAll('.trend-chart circle').length>100);await page.getByText('Read the trend data',{exact:true}).click();let labels=await page.locator('.trend-panel tbody th').allTextContents();assert.ok(labels.length>100);assert.equal(new Set(labels).size,labels.length);assert.match(labels[0],/^\d{2} \w+ 2026$/);
  await page.getByLabel('Trend interval',{exact:true}).selectOption('week');await page.waitForURL(/interval=week/);await page.waitForFunction(()=>document.querySelector('.chart-date')?.textContent?.trim().startsWith('Week of'));await page.getByLabel('Trend interval',{exact:true}).selectOption('quarter');await page.waitForURL(/interval=quarter/);await page.waitForFunction(()=>document.querySelector('.chart-date')?.textContent?.trim().startsWith('Q1 '));
  await page.getByLabel('Category',{exact:true}).selectOption('');await page.waitForURL(/category=&/);await page.waitForFunction(()=>document.querySelectorAll('.trend-group').length>=5);assert.equal(await page.locator('.trend-group').count(),5);await a11y('All-category rating insights');
  const target=page.url();await page.locator('.ranking-list a').first().click();await page.getByRole('link',{name:'← Back to insights',exact:true}).click();await page.locator('.trend-group').first().waitFor();assert.equal(page.url(),target);await screenshot('12-complete-insights.png');
 });
 await check('Overview totals match the API and inverted dates show actionable validation',async()=>{
  await page.getByLabel('Ranking size',{exact:true}).fill('0');await page.getByRole('alert').filter({hasText:'Use 1–200 minimum reviews'}).waitFor();await page.getByLabel('Ranking size',{exact:true}).fill('10');const summary=await(await context.request.get(base+'/api/v1/analytics/summary')).json();const places=summary.categories.reduce((n,c)=>n+c.places,0);assert.equal(await page.locator('.overview-totals dd').nth(0).textContent(),summary.cities.toLocaleString('en-US'));assert.equal(await page.locator('.overview-totals dd').nth(1).textContent(),places.toLocaleString('en-US'));await page.getByLabel('From date',{exact:true}).fill('2026-10-01');await page.getByLabel('To date',{exact:true}).fill('2026-01-01');await page.getByRole('alert').filter({hasText:'From date must be on or before'}).waitFor();await page.getByLabel('To date',{exact:true}).fill('2026-12-31');await page.locator('.trend-group').first().waitFor();
 });
 await check('A deleted last item on a city page recovers to the last available page',async()=>{
  const extras=await(await context.request.get(base+`/api/v1/cities/${cityId}/places?q=Extra%20Garden&page_size=100`)).json();assert.equal(extras.total,13);const remove=extras.data[12];const latest=await context.request.get(base+`/api/v1/cities/${cityId}/places/${remove._id}`);assert.equal((await context.request.delete(base+`/api/v1/cities/${cityId}/places/${remove._id}`,{headers:{...auth(),'If-Match':latest.headers().etag}})).status(),204);await page.goto(cityUrl);await page.waitForURL(url=>!url.searchParams.has('page'));await waitPlaces();await page.waitForFunction(()=>document.querySelectorAll('.place-card').length===12);assert.equal(await page.locator('.place-card').count(),12);
 });
 await check('Deleted destinations provide a clear return path and recoverable catalog failures offer retry',async()=>{
  await page.goto(base+`/places/${cityId}/ffffffffffffffffffffffff?from=${encodeURIComponent(new URL(cityUrl).pathname+new URL(cityUrl).search)}`);await page.getByRole('heading',{name:'This place could not be loaded',exact:true}).waitFor();await page.getByRole('link',{name:'Return to city places',exact:true}).click();await waitPlaces();
  let fail=true;await page.route('**/api/v1/analytics/summary',route=>fail?route.abort():route.continue());await page.goto(base+'/explore');await page.getByRole('button',{name:'Retry filter options',exact:true}).waitFor();fail=false;await page.getByRole('button',{name:'Retry filter options',exact:true}).click();await page.locator('#category option').filter({hasText:category}).waitFor({state:'attached'});await page.unroute('**/api/v1/analytics/summary');await a11y('Discovery after catalog recovery');
 });
 await check('New overview and city filters fit mobile and tablet widths',async()=>{
  for(const width of [390,768]){await page.setViewportSize({width,height:900});for(const url of [base+'/insights',cityUrl]){await page.goto(url);await page.locator('app-loading').waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);}}await page.setViewportSize({width:390,height:900});await page.goto(cityUrl);await waitPlaces();await screenshot('13-city-filter-phone.png');await a11y('City filters phone');
 });
 assert.deepEqual(errors,[]);
}catch(e){console.error(e);console.error(JSON.stringify({url:page.url(),text:await page.locator('main').innerText()}));await screenshot('journey-failure.png');process.exitCode=1;}
finally{
 if(cityId){try{const session=await context.request.post(base+'/api/v1/auth/login',{data:{username:'admin',password:'CourseworkAdmin!2026'}});token=(await session.json()).access_token;const latest=await context.request.get(base+'/api/v1/cities/'+cityId);await context.request.delete(base+'/api/v1/cities/'+cityId,{headers:{...auth(),'If-Match':latest.headers().etag}});}catch{}}
 await fs.writeFile(path.join(evidence,'journey-browser-results.json'),JSON.stringify({generatedAt:new Date().toISOString(),base,browser:browser.version(),checks,errors,accessibility,contrast,endpointCalls:[...endpointCalls].sort(),passed:!process.exitCode},null,2));await browser.close();
}

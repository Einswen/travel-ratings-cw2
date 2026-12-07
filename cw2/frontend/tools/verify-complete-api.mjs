/** Exercise the previously missing CW1 capabilities through real Angular controls. */
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const evidence=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../evidence');
const base=process.env.WEB_URL||'http://127.0.0.1:4200';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce',timezoneId:'Asia/Shanghai'});
const page=await context.newPage();page.setDefaultTimeout(15000);
const checks=[],errors=[],accessibility=[],contrast=[];const endpointCalls=new Set();
page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{const u=new URL(r.url());if(u.pathname.startsWith('/api/v1/'))endpointCalls.add(r.method()+' '+u.pathname.replace(/[a-f0-9]{24}/g,'{id}'));});
const stamp=Date.now(),username=`cw2_full_${stamp}`,password='CompleteWorkflow!2026',marker=`Complete API ${stamp}`,cityName=`AAA Journey ${stamp}`,placeName=`Journey Garden ${stamp}`;
let userToken='',adminToken='',cityId='',reviewPath='';
page.on('dialog',d=>d.accept());
async function check(name,fn){const t=Date.now();await fn();checks.push({name,status:'passed',milliseconds:Date.now()-t});console.log('PASS '+name);}
async function screenshot(name){await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:path.join(evidence,name),fullPage:true});}
async function login(name,secret){await page.goto(base+'/sign-in');await page.getByLabel('Username',{exact:true}).fill(name);await page.getByLabel('Password',{exact:true}).fill(secret);await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.waitForURL(/\/explore/);return page.evaluate(()=>JSON.parse(sessionStorage.getItem('travel-session')).token);}
async function saved(text){await page.getByRole('status').filter({hasText:text}).waitFor();await page.locator('.destination-editor').waitFor({state:'hidden'});}
async function visibleText(text){await page.getByText(text,{exact:true}).first().waitFor();}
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

try {
 await check('Cities support search, pagination and a city-scoped place collection',async()=>{
  await page.goto(base+'/cities');await page.locator('.city-card').first().waitFor();await page.getByLabel('City name',{exact:true}).fill('London');await page.locator('.city-card').filter({hasText:'London'}).waitFor();assert.equal(await page.locator('.city-card').count(),1);await page.locator('.city-card h3 a').click();await page.getByRole('heading',{name:'Places to discover',exact:true}).waitFor();assert.ok(await page.locator('.place-card').count()>0);await screenshot('06-city-places.png');await a11y('City places');
 });
 await check('Nearby search uses validated coordinates and displays measured distances',async()=>{
  await page.goto(base+'/cities');await page.getByRole('button',{name:'Find nearby cities',exact:true}).click();await page.locator('.nearby-results li a').first().waitFor();assert.match(await page.locator('.nearby-results').textContent(),/London/);await screenshot('07-nearby-cities.png');await a11y('Cities and nearby search');
 });
 await check('Authenticated travellers can mark a review helpful and reverse the action',async()=>{
  await page.goto(base+'/register');await page.getByLabel('Display name',{exact:true}).fill('Full Journey Traveller');await page.getByLabel('Username',{exact:true}).fill(username);await page.getByLabel('Password',{exact:true}).fill(password);await page.getByRole('button',{name:'Create account',exact:true}).click();await page.waitForURL(/\/explore/);userToken=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('travel-session')).token);await page.locator('.place-card h3 a').first().click();await page.getByRole('button',{name:'Write a review',exact:true}).click();await page.getByLabel('Your experience',{exact:true}).fill(marker);await page.getByRole('button',{name:'Publish review',exact:true}).click();const article=page.locator('article.review').filter({hasText:marker});await article.waitFor();const ids=new URL(page.url()).pathname.split('/');const reviews=await(await context.request.get(base+`/api/v1/cities/${ids[2]}/places/${ids[3]}/reviews`)).json();reviewPath=`/api/v1/cities/${ids[2]}/places/${ids[3]}/reviews/${reviews.data.find(x=>x.comment===marker)._id}`;
  const helpful=article.getByRole('button',{name:/Helpful/});await helpful.click();await page.waitForFunction(()=>document.querySelector('app-review-conversation button[aria-pressed=true]'));assert.equal(await helpful.getAttribute('aria-pressed'),'true');await helpful.click();await page.waitForFunction(()=>!document.querySelector('app-review-conversation button[aria-pressed=true]'));assert.equal(await helpful.getAttribute('aria-pressed'),'false');
 });
 await check('Reply creation, partial update, full replacement and deletion persist',async()=>{
  const article=page.locator('article.review').filter({hasText:marker});await article.getByRole('button',{name:/Replies ·/}).click();await article.getByLabel('Your reply',{exact:true}).fill('First reply '+marker);await article.getByRole('button',{name:'Post reply',exact:true}).click();await article.locator('.reply').filter({hasText:'First reply '+marker}).waitFor();
  await article.getByRole('button',{name:'Edit reply',exact:true}).click();await article.getByLabel('Edit your reply',{exact:true}).fill('Partial reply '+marker);await article.getByRole('button',{name:'Save reply',exact:true}).click();await article.locator('.reply').filter({hasText:'Partial reply '+marker}).waitFor();
  await article.getByRole('button',{name:'Edit reply',exact:true}).click();await article.getByLabel('Edit your reply',{exact:true}).fill('Replaced reply '+marker);await article.getByLabel('Save method',{exact:true}).selectOption('PUT');await article.getByRole('button',{name:'Save reply',exact:true}).click();await article.locator('.reply').filter({hasText:'Replaced reply '+marker}).waitFor();await screenshot('08-review-discussion.png');await a11y('Review discussion');
  await article.getByRole('button',{name:'Delete reply',exact:true}).click();await article.getByText('Reply deleted.',{exact:true}).waitFor();await article.locator('.reply').waitFor({state:'hidden'});
 });
 await check('Stale reply edits keep the draft and require an explicit version reload',async()=>{
  const article=page.locator('article.review').filter({hasText:marker});await article.getByLabel('Your reply',{exact:true}).fill('Versioned reply '+marker);await article.getByRole('button',{name:'Post reply',exact:true}).click();await article.locator('.reply').filter({hasText:'Versioned reply '+marker}).waitFor();
  const listed=await(await context.request.get(base+reviewPath+'/replies')).json();const replyPath=reviewPath+'/replies/'+listed.data[0]._id;
  await article.getByRole('button',{name:'Edit reply',exact:true}).click();await article.getByLabel('Edit your reply',{exact:true}).fill('Preserve this reply draft');
  const latest=await context.request.get(base+replyPath);assert.equal((await context.request.patch(base+replyPath,{headers:{Authorization:'Bearer '+userToken,'If-Match':latest.headers().etag},data:{text:'Concurrent reply'}})).status(),200);
  await article.getByRole('button',{name:'Save reply',exact:true}).click();await article.getByRole('alert').filter({hasText:'Your draft is kept'}).waitFor();assert.equal(await article.getByLabel('Edit your reply',{exact:true}).inputValue(),'Preserve this reply draft');assert.equal(await article.getByRole('button',{name:'Save reply',exact:true}).isDisabled(),true);
  await article.getByRole('button',{name:'Reload saved reply',exact:true}).click();await page.waitForFunction(()=>document.querySelector('app-review-conversation textarea')?.value==='Concurrent reply');await article.getByRole('button',{name:'Cancel edit',exact:true}).click();await article.getByRole('button',{name:'Delete reply',exact:true}).click();await article.getByText('Reply deleted.',{exact:true}).waitFor();
 });
 await check('Review PATCH retains the rating and updates the visible contribution',async()=>{
  let article=page.locator('article.review').filter({hasText:marker});await article.getByRole('button',{name:'Edit review',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#review-comment')?.value.startsWith('Complete API'));await page.getByLabel('Your experience',{exact:true}).fill(marker+' updated');await page.getByLabel('Save method',{exact:true}).selectOption('PATCH');await page.getByRole('button',{name:'Save changes',exact:true}).click();article=page.locator('article.review').filter({hasText:marker+' updated'});await article.waitFor();const response=await context.request.get(base+reviewPath);assert.equal((await response.json()).rating,5);
  await article.getByRole('button',{name:'Delete review',exact:true}).click();await article.getByRole('button',{name:'Confirm delete',exact:true}).click();await page.getByText('Review deleted. Ratings have been refreshed.',{exact:true}).waitFor();reviewPath='';
 });
 await check('Profile changes refresh identity and account deactivation ends the session',async()=>{
  await page.goto(base+'/account');await page.getByLabel('Display name',{exact:true}).fill('Updated Journey Traveller');await page.getByRole('button',{name:'Save profile',exact:true}).click();await page.getByText('Profile saved.',{exact:true}).waitFor();assert.match(await page.locator('.account-link').textContent(),/Updated Journey Traveller/);
  await page.goto(base+'/manage');await page.waitForURL(/\/account$/);assert.equal(await page.getByRole('heading',{name:'Care for the places people discover.'}).count(),0);
  await page.getByRole('button',{name:'Deactivate account',exact:true}).click();await page.getByRole('button',{name:'Confirm deactivation',exact:true}).click();await page.waitForURL(/\/explore/);assert.equal((await context.request.get(base+'/api/v1/users/me',{headers:{Authorization:'Bearer '+userToken}})).status(),401);
 });
 await check('Administrators create cities and nested places using full forms',async()=>{
  adminToken=await login('admin','CourseworkAdmin!2026');await page.getByRole('link',{name:'Destination desk',exact:true}).click();await visibleText('Connected');await page.getByRole('button',{name:'Add city',exact:true}).click();await page.getByLabel('City name',{exact:true}).fill(cityName);await page.getByLabel('Country',{exact:true}).fill('Journey Country');await page.getByLabel('Description',{exact:true}).fill('A city for a complete travel workflow.');await page.getByRole('button',{name:'Save city',exact:true}).click();await saved('City saved.');const list=await(await context.request.get(base+'/api/v1/cities?name='+encodeURIComponent(cityName))).json();cityId=list.data[0]._id;await page.getByRole('button',{name:cityName+' Journey Country',exact:true}).click();await page.getByRole('button',{name:'Add place',exact:true}).click();await page.getByLabel('Place name',{exact:true}).fill(placeName);await page.getByLabel('Street address',{exact:true}).fill('1 Journey Lane');await page.getByLabel('Description',{exact:true}).fill('A garden with a quiet walking path.');await page.getByRole('button',{name:'Save place',exact:true}).click();await saved('Place saved.');await page.getByRole('link',{name:placeName,exact:true}).waitFor();
 });
 await check('City and place PATCH/PUT operations preserve their nested resources',async()=>{
  await page.getByRole('button',{name:'Edit '+placeName,exact:true}).click();await page.getByLabel('Description',{exact:true}).fill('Updated garden description.');await page.getByRole('button',{name:'Save place',exact:true}).click();await saved('Place saved.');
  await page.getByRole('button',{name:'Edit '+placeName,exact:true}).click();await page.getByLabel('Street address',{exact:true}).fill('2 Journey Lane');await page.getByLabel('Save method',{exact:true}).selectOption('PUT');await page.getByRole('button',{name:'Save place',exact:true}).click();await saved('Place saved.');await page.getByText('Park · 2 Journey Lane',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Edit '+cityName,exact:true}).click();await page.getByLabel('Description',{exact:true}).fill('A city with a lovely walking garden.');await page.getByRole('button',{name:'Save city',exact:true}).click();await saved('City saved.');
  await page.getByRole('button',{name:'Edit '+cityName,exact:true}).click();await page.getByLabel('Description',{exact:true}).fill('A replaced city description.');await page.getByLabel('Save method',{exact:true}).selectOption('PUT');await page.getByRole('button',{name:'Save city',exact:true}).click();await saved('City saved.');await page.getByRole('link',{name:placeName,exact:true}).waitFor();await screenshot('09-destination-management.png');await a11y('Destination management');
 });
 await check('A concurrent city change rejects the stale save and retains the draft',async()=>{
  await page.getByRole('button',{name:'Edit '+cityName,exact:true}).click();await page.getByLabel('Description',{exact:true}).fill('Keep this city draft');const latest=await context.request.get(base+'/api/v1/cities/'+cityId);const concurrent=await context.request.patch(base+'/api/v1/cities/'+cityId,{headers:{Authorization:'Bearer '+adminToken,'If-Match':latest.headers().etag},data:{description:'Concurrent change'}});assert.equal(concurrent.status(),200);await page.getByRole('button',{name:'Save city',exact:true}).click();await page.getByRole('alert').filter({hasText:'Your draft is kept'}).waitFor();assert.equal(await page.getByLabel('Description',{exact:true}).inputValue(),'Keep this city draft');await page.getByRole('button',{name:'Reload saved details',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#dest-description')?.value==='Concurrent change');await page.getByRole('button',{name:'Cancel changes',exact:true}).click();
 });
 await check('Administrator account lists and paginated audit logs show server data',async()=>{
  await page.getByRole('button',{name:'Accounts',exact:true}).click();await page.getByRole('rowheader',{name:'admin',exact:true}).waitFor();await a11y('Administrator accounts');await page.getByRole('button',{name:'Activity',exact:true}).click();await page.getByRole('rowheader',{name:'city.update',exact:true}).first().waitFor();await screenshot('10-activity-log.png');await a11y('Administrator activity');
 });
 await check('Administrators change a member role and account status',async()=>{
  const member='cw2_role_'+Date.now();
  const created=await context.request.post(base+'/api/v1/auth/register',{data:{username:member,password:'RoleCheck!2026',display_name:'Role Check'}});
  assert.equal(created.status(),201);
  await page.getByRole('button',{name:'Accounts',exact:true}).click();
  await page.getByRole('rowheader',{name:'admin',exact:true}).waitFor();
  for(let i=0;i<8;i++){if(await page.getByRole('rowheader',{name:member,exact:true}).count())break;const next=page.getByRole('button',{name:'Next accounts',exact:true});if(await next.isDisabled())break;await next.click();await page.waitForTimeout(300);}
  await page.getByLabel('Role for '+member,{exact:true}).selectOption('admin');
  await page.getByText('Role changed to admin.',{exact:true}).waitFor();
  await page.getByLabel('Role for '+member,{exact:true}).selectOption('user');
  await page.getByText('Role changed to user.',{exact:true}).waitFor();
  await page.getByRole('row',{name:new RegExp(member)}).getByRole('button',{name:'Deactivate',exact:true}).click();
  await page.getByText('Account deactivated.',{exact:true}).waitFor();
  await page.getByRole('row',{name:new RegExp(member)}).getByRole('button',{name:'Reactivate',exact:true}).click();
  await page.getByText('Account reactivated.',{exact:true}).waitFor();
 });
 await check('Administrative deletion removes the selected place and city',async()=>{
  await page.getByRole('button',{name:'Destinations',exact:true}).click();await page.getByRole('button',{name:'Delete '+placeName,exact:true}).click();await page.getByText('Place deleted.',{exact:true}).waitFor();await page.getByRole('link',{name:placeName,exact:true}).waitFor({state:'hidden'});await page.getByRole('button',{name:'Delete '+cityName,exact:true}).click();await page.getByText('City deleted.',{exact:true}).waitFor();assert.equal((await context.request.get(base+'/api/v1/cities/'+cityId)).status(),404);cityId='';
 });
 await check('New public, account and management routes fit phone and tablet widths',async()=>{
  for(const width of [390,768]){await page.setViewportSize({width,height:900});for(const route of ['/cities','/manage','/account']){await page.goto(base+route);await page.waitForTimeout(350);const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);assert.equal(overflow,false,route+' overflow at '+width);}}await page.setViewportSize({width:390,height:900});await page.goto(base+'/explore');await page.locator('.place-card').first().waitFor();await screenshot('11-photographic-phone.png');
 });
 await check('Discovery loads local photographs and contains no coursework banners',async()=>{
  await page.setViewportSize({width:1440,height:1050});await page.goto(base+'/explore');await page.locator('.place-card').first().waitFor();await page.waitForFunction(()=>[...document.querySelectorAll('img')].filter(x=>x.loading!=='lazy').every(x=>x.complete&&x.naturalWidth>0));assert.equal(await page.getByText(/synthetic coursework|COM661 coursework|travel playground/).count(),0);assert.match(await page.locator('.hero-picture>img').getAttribute('src'),/\/photos\/.*\.jpg$/);await screenshot('storybook-desktop.png');await a11y('Photographic discovery');
 });
 assert.deepEqual(errors,[]);console.log('Completed '+checks.length+' extended scenarios');
} catch(error){await screenshot('extended-failure.png');console.error(error);process.exitCode=1;}
finally{
 if(reviewPath&&userToken){try{const r=await context.request.get(base+reviewPath);await context.request.delete(base+reviewPath,{headers:{Authorization:'Bearer '+userToken,'If-Match':r.headers().etag}});}catch{}}
 if(cityId&&adminToken){try{const r=await context.request.get(base+'/api/v1/cities/'+cityId);await context.request.delete(base+'/api/v1/cities/'+cityId,{headers:{Authorization:'Bearer '+adminToken,'If-Match':r.headers().etag}});}catch{}}
 if(userToken){try{await context.request.delete(base+'/api/v1/users/me',{headers:{Authorization:'Bearer '+userToken}});}catch{}}
 await fs.writeFile(path.join(evidence,'extended-browser-results.json'),JSON.stringify({generatedAt:new Date().toISOString(),browser:browser.version(),checks,errors,accessibility,contrast,endpointCalls:[...endpointCalls].sort(),passed:!process.exitCode},null,2));await browser.close();
}

import {chromium} from '/home/sam/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const browser=await chromium.launch({executablePath:'/opt/google/chrome/chrome',headless:true,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:1440,height:1000},locale:'ru-RU',colorScheme:'dark',hasTouch:true,reducedMotion:'reduce'});
const page=await context.newPage();
const checks=[],defects=[],errors=[],viewports=[],assets=[];let bookingPosts=0,subscriptionPosts=0;
page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&/\.(?:css|js|webp|png|jpg)(?:\?|$)/.test(r.url()))assets.push({url:r.url(),status:r.status()});});
await page.route('**/api/bookings',route=>{bookingPosts++;return route.abort();});
await page.route('**/api/subscriptions',route=>{subscriptionPosts++;return route.fulfill({status:200,contentType:'application/json',body:'{"subscribed":true}'});});
const count=(selector,n)=>page.waitForFunction(([s,n])=>document.querySelectorAll(s).length===n,[selector,n]);
const home=async()=>{await page.goto('http://127.0.0.1:8000/');await count('.journey-card',3);await count('.flight',12);};
const shot=(name,opts={})=>page.screenshot({path:`shots/awwwards-qa-${name}.png`,animations:'disabled',...opts});
const price=t=>Number(t.replace(/\D/g,''));
const check=async(name,fn)=>{try{await fn();checks.push(name);console.log('PASS',name);}catch(error){defects.push({name,error:String(error)});await shot(`failure-${defects.length}`);console.log('FAIL',name,String(error));}};
try {
 await home();
 const catalog=await(await page.request.get('http://127.0.0.1:8000/api/catalog')).json();
 const tours=(await(await page.request.get('http://127.0.0.1:8000/api/tours')).json()).tours;
 const route=catalog.routes.find(r=>r.arrival_code==='IST');
 const stays=tours.filter(t=>t.remaining>0).sort((a,b)=>Number(a.arrival_code===route.arrival_code)-Number(b.arrival_code===route.arrival_code)).slice(0,2);
 await check('JourneyCollection shows one actual route and two available Oracle hotel packages with exact prices',async()=>{
  assert.match(await page.locator('#journey-collection-title').innerText(),/Somewhere worth going/);
  assert.equal(price(await page.locator('.journey-feature .journey-price strong').innerText()),route.min_price);
  assert.deepEqual((await page.locator('.journey-stay .journey-price strong').allTextContents()).map(price),stays.map(t=>t.price));
  assert.deepEqual(await page.locator('.journey-hotel').allTextContents(),stays.map(t=>t.hotel_name));
  await page.locator('.journey-collection').scrollIntoViewIfNeeded();await page.waitForFunction(()=>[...document.querySelectorAll('.journey-card img')].every(i=>i.complete&&i.naturalWidth>0));
 });
 await check('Journey destination card opens correct details through keyboard Enter with visible focus',async()=>{
  const feature=page.locator('.journey-feature');await feature.focus();assert.equal(await feature.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');await feature.press('Enter');
  await page.locator('.travel-details').waitFor();assert(page.url().endsWith('#destination/ALA/IST'));assert.equal(await page.locator('#travel-details-title').innerText(),'Istanbul');await count('.travel-details .flight',3);
 });
 await check('Journey hotel cards tap into the correct hotel and preserve exact package total and breakdown',async()=>{
  for(let index=0;index<stays.length;index++){
   await home();await page.locator('.journey-stay').nth(index).tap();await page.locator('.travel-details').waitFor();assert(page.url().endsWith(`#tour/${stays[index].tour_id}`));
   assert.equal(await page.locator('.travel-stay h3').innerText(),stays[index].hotel_name);assert.equal(price(await page.locator('.travel-grand-total strong').innerText()),stays[index].price);
   assert.deepEqual((await page.locator('.travel-price-breakdown dd').allTextContents()).map(price),[stays[index].flight_price,stays[index].price-stays[index].flight_price]);
  }
 });
 await check('Journey tour card supports Space and Escape-closing booking without submitting',async()=>{
  await home();const card=page.locator('.journey-stay').first();await card.focus();await card.press('Space');await page.locator('.travel-details').waitFor();
  await page.getByRole('button',{name:'Continue to booking',exact:true}).click();await page.locator('dialog[open]').waitFor();await page.getByRole('button',{name:'Assign a seat for me',exact:true}).click();await page.waitForTimeout(100);
  assert.equal(price(await page.locator('.booking-summary strong').innerText()),stays[0].price);await page.keyboard.press('Escape');await page.locator('dialog[open]').waitFor({state:'hidden'});
 });
 await check('375/768/1440 light layouts keep hero CTA/search reachable and Journey captions unclipped',async()=>{
  for(const [width,height] of [[375,812],[768,1024],[1440,1000]]) {
   await page.setViewportSize({width,height});await home();
   for(const theme of ['light']) {
    assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    const geom=await page.evaluate(()=>{
     const inspect=s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();const x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;const at=document.elementFromPoint(x,y);return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,hit:e===at||e.contains(at),visible:r.top>=0&&r.bottom<=innerHeight};};
     return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,cta:inspect('.hero-search-link'),explore:inspect('.hero-explore-link'),search:inspect('.search-wrap'),searchButton:inspect('.search-button')};
    });
    viewports.push({width,height,theme,...geom});assert(geom.scrollWidth<=width);assert(geom.cta.visible&&geom.cta.hit,'Hero search CTA should be visible and clickable');assert(geom.explore.visible&&geom.explore.hit,'Explore CTA should be visible and clickable');
    await shot(`hero-${width}-${theme}`);
    await page.locator('.hero-search-link').click();await page.waitForTimeout(150);await page.locator('.search-button').scrollIntoViewIfNeeded();assert(await page.getByRole('button',{name:'Find flights',exact:true}).isVisible());
    await page.locator('.journey-collection').scrollIntoViewIfNeeded();await page.waitForFunction(()=>[...document.querySelectorAll('.journey-card img')].every(i=>i.complete&&i.naturalWidth>0));
    const invalid=await page.locator('.journey-card').evaluateAll(cards=>cards.flatMap(card=>{const c=card.getBoundingClientRect(),tag=card.querySelector('.journey-tag').getBoundingClientRect(),caption=card.querySelector('.journey-caption').getBoundingClientRect();return [c.left<-.5||c.right>innerWidth+.5?'card outside viewport':null,tag.bottom+3>caption.top?'tag overlaps caption':null,caption.left<c.left||caption.right>c.right||caption.bottom>c.bottom?'caption clipped':null].filter(Boolean);}));assert.deepEqual(invalid,[]);
    await page.locator('.journey-collection').screenshot({path:`shots/awwwards-qa-journey-${width}-${theme}.png`,animations:'disabled'});
   }
  }
 });
 await check('Journey Russian labels and details callbacks translate correctly',async()=>{
  await page.getByRole('button',{name:'Русский',exact:true}).click();await home();assert.equal(await page.locator('html').getAttribute('lang'),'ru');assert.match(await page.locator('#journey-collection-title').innerText(),/Туда, где стоит побывать/);assert.match(await page.locator('.journey-feature').getAttribute('aria-label'),/Выбрать направление: Алматы → Стамбул/);await page.locator('.journey-stay').first().click();await page.locator('.travel-details').waitFor();assert.match(await page.locator('#travel-details-title').innerText(),/Выходные в Алматы/);
 });
 await check('Collection reveals after asynchronous tours arrive with normal motion enabled',async()=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.route('**/api/tours',async route=>{await new Promise(resolve=>setTimeout(resolve,1800));await route.continue();});
  await page.goto('http://127.0.0.1:8000/');await count('.flight',12);assert.equal(await page.locator('.journey-collection').count(),0);
  await count('.journey-card',3);await page.locator('.journey-collection').scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>{const element=document.querySelector('.journey-collection');return element?.classList.contains('is-visible')&&getComputedStyle(element).opacity==='1';},null,{timeout:4000});
  await shot('delayed-tours-revealed');await page.unroute('**/api/tours');
 });
 await check('Empty catalogue and tours omit JourneyCollection without errors or fake offers',async()=>{
  await page.route('**/api/catalog',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({airports:[],dates:[],flight_count:0,route_count:0,routes:[]})}));
  await page.route('**/api/flights*',route=>route.fulfill({status:200,contentType:'application/json',body:'{"flights":[]}'}));
  await page.route('**/api/tours',route=>route.fulfill({status:200,contentType:'application/json',body:'{"tours":[]}'}));
  await page.goto('http://127.0.0.1:8000/');await page.locator('#panel-flights .empty').waitFor();
  assert.equal(await page.locator('.journey-collection').count(),0);assert.equal(await page.locator('.journey-card').count(),0);assert(await page.locator('.hero').isVisible());await shot('empty-catalogue');
 });
 await check('No JavaScript errors, failed assets or real writes',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(assets,[]);assert.equal(bookingPosts,0);assert.equal(subscriptionPosts,0);});
 const report={passed:!defects.length,checks,defects,errors,assets,viewports,bookingPosts,subscriptionPosts,limitations:['Headless Chrome with touch emulation, not physical mobile hardware.','No booking/subscription writes; both endpoints intercepted. GET responses were real except explicit delayed/empty-data fixtures.','Visual screenshots inspect layout, not a full WCAG or visual-quality certification.']};
 await fs.writeFile('shots/awwwards-qa-journey-results.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));if(defects.length)process.exitCode=1;
}finally{await browser.close();}

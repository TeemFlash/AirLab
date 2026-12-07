import {chromium} from '/home/sam/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const base='http://127.0.0.1:8000';
const browser=await chromium.launch({executablePath:'/opt/google/chrome/chrome',headless:true,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:1440,height:1000},locale:'ru-RU',colorScheme:'dark',hasTouch:true});
const page=await context.newPage();
const checks=[],defects=[],errors=[],failedAssets=[],viewports=[],animation=[],subscriptionRequests=[];
let bookingPosts=0;
page.on('pageerror',error=>errors.push(error.message));
page.on('response',response=>{if(response.status()>=400&&/\.(?:webp|jpg|png|js|css)(?:\?|$)/.test(response.url()))failedAssets.push({url:response.url(),status:response.status()});});
await page.route('**/api/bookings',route=>{bookingPosts++;return route.abort();});
await page.route('**/api/subscriptions',async route=>{subscriptionRequests.push({method:route.request().method(),data:route.request().postDataJSON(),hasCsrf:Boolean(route.request().headers()['x-csrf-token'])});await route.fulfill({status:200,contentType:'application/json',body:'{"subscribed":true}'});});
const count=(selector,n)=>page.waitForFunction(([s,n])=>document.querySelectorAll(s).length===n,[selector,n]);
const home=async()=>{await page.goto(base+'/');await count('.flight',12);};
const shot=(name,extra={})=>page.screenshot({path:`shots/airport-${name}.png`,animations:'disabled',...extra});
const money=value=>Number(value.replace(/\D/g,''));
const select=async(label,option,tap=false)=>{const trigger=page.getByRole('combobox',{name:label,exact:true});await trigger.click();const row=page.getByRole('option').filter({has:page.locator('.select-field-option-label',{hasText:new RegExp(`^${option}$`)})});if(tap)await row.tap();else await row.click();};
const tab=async(name)=>{await page.getByRole('tab',{name,exact:true}).click();await page.waitForTimeout(180);};
const check=async(name,fn)=>{try{await fn();checks.push(name);console.log(`PASS ${name}`);}catch(error){defects.push({name,error:String(error)});await shot(`failure-${defects.length}`).catch(()=>{});console.log(`FAIL ${name}: ${error}`);}};
const noOverflow=async(label)=>{const result=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth}));assert(result.scrollWidth<=result.width,`${label}: ${JSON.stringify(result)}`);return result;};
const noBrokenImages=async()=>assert.deepEqual(await page.locator('img').evaluateAll(images=>images.filter(img=>img.complete&&!img.naturalWidth).map(img=>img.src)),[]);
try{
 await home();
 const catalog=await(await page.request.get(base+'/api/catalog')).json();
 const economy=await(await page.request.get(base+'/api/flights')).json();
 const business=await(await page.request.get(base+'/api/flights?fare_class=BUSINESS')).json();
 const tours=await(await page.request.get(base+'/api/tours')).json();
 const firstTour=tours.tours[0];
 await check('English and white light theme default despite Russian browser and dark OS',async()=>{
  assert.equal(await page.locator('html').getAttribute('lang'),'en');assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
  assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');assert.equal(await page.locator('select').count(),0);assert.match(await page.title(),/Zhumak Airlines/);assert.equal(await page.locator('.theme-toggle,footer a[href="/credits.html"],.pricing-note').count(),0);assert.equal((await page.locator('.brand').first().innerText()).trim(),'');assert.equal(await page.locator('.brand').first().locator('svg').count(),1);assert.match(await page.locator('.brand').first().getAttribute('aria-label'),/Zhumak/);
 });
 await check('Oracle catalogue and live minimum prices: 12 flights, 4 routes, 3 hotel packages',async()=>{
  assert.equal(catalog.flight_count,12);assert.equal(catalog.routes.length,4);assert.equal(tours.tours.length,3);
  assert.deepEqual(await page.locator('.stats-strip strong').allTextContents(),['12','4','3']);
  assert.deepEqual((await page.locator('.pricing-value strong').allTextContents()).map(money),[Math.min(...economy.flights.map(f=>f.price)),Math.min(...business.flights.map(f=>f.price)),Math.min(...tours.tours.map(t=>t.price))]);
 });
 await check('Styled select keyboard, airport filtering, date/class search, clear and swap',async()=>{
  const from=page.getByRole('combobox',{name:'From',exact:true});await from.focus();await from.press('Home');await from.press('ArrowDown');await from.press('Enter');assert.match(await from.innerText(),/Almaty/);
  await select('To','Istanbul',true);await select('Departure date','11 December');
  const cabin=page.getByRole('combobox',{name:'Travel class',exact:true});await cabin.press('End');await cabin.press('Enter');assert.match(await cabin.innerText(),/Business/);
  await page.getByRole('button',{name:'Find flights',exact:true}).click();await count('.flight',1);assert.match(await page.locator('.flight').innerText(),/ALA[\s\S]*IST/);assert.equal(money(await page.locator('.flight-fare strong').innerText()),business.flights.find(f=>f.departure_code==='ALA'&&f.arrival_code==='IST'&&f.departure_time.startsWith('2026-12-11')).price);
  await page.getByRole('button',{name:'Clear filters',exact:false}).click();await count('.flight',12);assert.match(await from.innerText(),/All airports/);
  await select('From','Almaty');await select('To','Istanbul');const swap=page.getByRole('button',{name:'Swap airports'});assert(await swap.isEnabled());await swap.press('Enter');assert.match(await from.innerText(),/Istanbul/);assert.match(await page.getByRole('combobox',{name:'To',exact:true}).innerText(),/Almaty/);
  await page.getByRole('button',{name:'Find flights',exact:true}).click();await count('.flight',3);assert((await page.locator('.flight').allTextContents()).every(text=>/IST[\s\S]*ALA/.test(text)));
  await page.getByRole('button',{name:'Clear filters',exact:false}).click();await count('.flight',12);
  await from.click();await from.press('a');assert.match(await page.locator('#'+await from.getAttribute('aria-activedescendant')).innerText(),/Almaty/);await from.press('Escape');assert.equal(await page.getByRole('listbox').count(),0);assert.match(await from.innerText(),/All airports/);
 });
 await check('Language persists and dark OS never changes the light theme',async()=>{
  await page.getByRole('button',{name:'Русский',exact:true}).click();await page.evaluate(()=>localStorage.setItem('airlab_theme','dark'));await page.reload();await count('.flight',12);
  assert.equal(await page.locator('html').getAttribute('lang'),'ru');assert.equal(await page.locator('html').getAttribute('data-theme'),'light');await page.emulateMedia({colorScheme:'light'});assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
  await page.getByRole('button',{name:'English',exact:true}).click();
 });
 await check('One Astana panorama, no background settings or decorative plane icons',async()=>{
  await home();assert.equal(await page.locator('#hero-title').innerText(),'Astana.');
  assert.equal(await page.locator('.hero-city-image').count(),1);assert.match(await page.locator('.hero-city-image').getAttribute('src'),/NQZ/);
  assert.equal(await page.locator('.hero-destination,.city-slide-button,.slide-pause,.motion-toggle,svg.lucide-plane').count(),0);
  await page.getByRole('button',{name:'Explore the city',exact:true}).click();await page.locator('.travel-details').waitFor();assert.equal(await page.locator('#travel-details-title').innerText(),'Astana');
 });
 await check('Aircraft fixed pose, monotonic translation and scale 0.96 to 1 without rotation or overshoot',async()=>{
  await home();await page.locator('.hero-aircraft').waitFor();
  for(const t of [0,1000,2300,4000,4600]){animation.push(await page.locator('.hero-aircraft').evaluate((el,time)=>{const a=el.getAnimations()[0];a.pause();a.currentTime=time+150;const m=new DOMMatrixReadOnly(getComputedStyle(el).transform);return {time,scale:m.a,rotationB:m.b,rotationC:m.c,x:m.e,y:m.f};},t));}
  assert(Math.abs(animation[0].scale-.96)<.001);assert(Math.abs(animation.at(-1).scale-1)<.001);assert(Math.abs(animation.at(-1).x)<.1);
  assert(animation.every(p=>Math.abs(p.rotationB)<.001&&Math.abs(p.rotationC)<.001&&p.scale>=.959&&p.scale<=1.001&&p.x>=-.1));
  for(let i=1;i<animation.length;i++){assert(animation[i].x<=animation[i-1].x);assert(animation[i].scale>=animation[i-1].scale);}
  await shot('aircraft-arrived');
 });
 await check('Tour cards open city-photo details with Oracle hotel, date, inclusions and price breakdown',async()=>{
  await tab('Hot tours');await count('.tour-card',3);await page.getByRole('button',{name:'Select tour A weekend in Almaty',exact:true}).click();await page.locator('.travel-details').waitFor();
  assert(page.url().endsWith(`#tour/${firstTour.tour_id}`));assert.equal(await page.locator('#travel-details-title').innerText(),'A weekend in Almaty');assert.match(await page.locator('.travel-detail-image').getAttribute('src'),/ALA/);
  assert.equal(await page.locator('.travel-stay h3').innerText(),firstTour.hotel_name);assert.equal(money(await page.locator('.travel-grand-total strong').innerText()),firstTour.price);
  assert.deepEqual((await page.locator('.travel-price-breakdown dd').allTextContents()).map(money),[firstTour.flight_price,firstTour.price-firstTour.flight_price]);
  assert.match(await page.locator('.travel-note').innerText(),/return flight is not included/);assert.match(await page.locator('.travel-flight-path').innerText(),/NQZ[\s\S]*ALA/);assert.equal(await page.locator('svg.lucide-plane').count(),0);await shot('tour-1440-light');
  await page.reload();await page.locator('.travel-stay h3').waitFor();assert.equal(await page.locator('.travel-stay h3').innerText(),firstTour.hotel_name);
 });
 await check('Continue to booking preserves price and draft through minimize/restore without POST',async()=>{
  await page.getByRole('button',{name:'Continue to booking',exact:true}).click();await page.locator('dialog[open]').waitFor();await page.getByRole('button',{name:'Assign a seat for me',exact:true}).click();await page.waitForTimeout(300);
  assert.equal(money(await page.locator('.booking-summary strong').innerText()),firstTour.price);assert.equal(await page.locator('.hotel-summary b').innerText(),firstTour.hotel_name);
  await page.getByLabel('Full name',{exact:true}).fill('Airport QA Passenger');await page.locator('dialog').getByLabel('Email',{exact:true}).fill('airport.qa@example.com');
  await page.getByRole('button',{name:'Minimize window',exact:true}).click();await page.locator('.minimized-window').waitFor();await page.locator('.minimized-window').click();await page.locator('dialog[open]').waitFor();
  assert.equal(await page.getByLabel('Full name',{exact:true}).inputValue(),'Airport QA Passenger');assert.equal(await page.locator('dialog').getByLabel('Email',{exact:true}).inputValue(),'airport.qa@example.com');
  await page.keyboard.press('Escape');await page.locator('dialog[open]').waitFor({state:'hidden'});
 });
 await check('Destination details have correct photo/flights; local jump, refresh, browser back and direct link work',async()=>{
  await home();await tab('Destinations');await count('.destination-card',4);await page.locator('.destination-card').filter({has:page.locator('.card-title',{hasText:/^Istanbul$/})}).click();await page.locator('.travel-details').waitFor();
  assert(page.url().endsWith('#destination/ALA/IST'));assert.equal(await page.locator('#travel-details-title').innerText(),'Istanbul');assert.match(await page.locator('.travel-detail-image').getAttribute('src'),/IST/);await count('.travel-details .flight',3);
  assert((await page.locator('.travel-details .flight').allTextContents()).every(text=>/ALA[\s\S]*IST/.test(text)));await shot('destination-1440-light');
  await page.getByRole('link',{name:'View available flights',exact:true}).click();assert(page.url().endsWith('#destination/ALA/IST'));assert(await page.locator('.travel-details').isVisible());
  await page.reload();await count('.travel-details .flight',3);await page.goBack();await page.locator('.hero').waitFor();
  await page.goto(base+'/#destination/ALA/IST');await count('.travel-details .flight',3);assert.equal(await page.locator('#travel-details-title').innerText(),'Istanbul');
 });
 await check('Semey editorial city page has no fabricated flights or prices',async()=>{
  await page.goto(base+'/#city/PLX');await page.locator('.travel-empty').waitFor();assert.equal(await page.locator('#travel-details-title').innerText(),'Semey');assert.match(await page.locator('.travel-detail-image').getAttribute('src'),/PLX/);assert.equal(await page.locator('.travel-details .flight').count(),0);assert.equal(await page.locator('.travel-grand-total').count(),0);assert.match(await page.locator('.travel-empty').innerText(),/No flights are currently available/);await shot('semey-1440-light');
 });
 await check('FAQ and subscription consent/success work with mocked POST and CSRF',async()=>{
  await home();const faq=page.locator('.faq-list details').nth(1);await faq.locator('summary').click();assert(await faq.evaluate(el=>el.open));await faq.locator('summary').press('Enter');assert.equal(await faq.evaluate(el=>el.open),false);
  await page.locator('#subscriber-email').fill('airport.qa@example.com');await page.getByRole('button',{name:'Subscribe',exact:true}).click();assert.equal(subscriptionRequests.length,0);
  await page.getByLabel('I agree to store my email for updates.',{exact:true}).check();await page.getByRole('button',{name:'Subscribe',exact:true}).click();await page.locator('.newsletter [role=status]').waitFor();assert.match(await page.locator('.newsletter [role=status]').innerText(),/does not send emails yet/);assert.equal(subscriptionRequests.length,1);assert(subscriptionRequests[0].hasCsrf&&subscriptionRequests[0].data.consent);await shot('faq-subscription-light');
 });
 await check('Responsive 320/375/768/1440 layouts and dropdowns fit light theme; swap is separate from fields',async()=>{
  for(const [width,height] of [[1440,1000],[768,1024],[375,812],[320,740]]){
   await page.setViewportSize({width,height});await home();await page.emulateMedia({reducedMotion:'reduce'});
   for(const theme of ['light']){
    assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));const dimensions=await noOverflow(`${width} ${theme}`);viewports.push({...dimensions,height,theme});await shot(`${width}-${theme}`);
    const geometry=await page.locator('.route-fields').evaluate(el=>{const a=el.querySelector('#departure').getBoundingClientRect(),b=el.querySelector('.swap').getBoundingClientRect(),c=el.querySelector('#arrival').getBoundingClientRect();return {a:{left:a.left,right:a.right,bottom:a.bottom},b:{left:b.left,right:b.right},c:{left:c.left,right:c.right,top:c.top}};});assert(width<=359 ? geometry.a.right<=geometry.b.left&&geometry.c.right<=geometry.b.left&&geometry.a.bottom<=geometry.c.top : geometry.a.right<=geometry.b.left&&geometry.b.right<=geometry.c.left);
    await page.getByRole('combobox',{name:'From',exact:true}).click();const popup=await page.getByRole('listbox').boundingBox();assert(popup.x>=0&&popup.x+popup.width<=width+.5&&popup.y>=0&&popup.y+popup.height<=height+.5);await shot(`dropdown-${width}-${theme}`);await page.keyboard.press('Escape');
   }
   
   await page.goto(base+`/#tour/${firstTour.tour_id}`);await page.locator('.travel-stay h3').waitFor();await noOverflow(`tour ${width}`);await shot(`tour-${width}-light`,{fullPage:true});await shot(`tour-${width}-dark`,{fullPage:true});
   await page.goto(base+'/#destination/ALA/IST');await count('.travel-details .flight',3);await noOverflow(`destination ${width}`);await shot(`destination-${width}-dark`,{fullPage:true});await noBrokenImages();
   if(width===375){await page.goto(base+`/#tour/${firstTour.tour_id}`);await page.getByRole('button',{name:'Continue to booking',exact:true}).click();await page.locator('dialog[open]').waitFor();await shot('modal-375-dark');await page.keyboard.press('Escape');await page.locator('dialog[open]').waitFor({state:'hidden'});await home();await page.getByRole('button',{name:'Open menu',exact:true}).click();await shot('menu-375-dark');await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Hot tours',exact:true}).click();await count('.tour-card',3);await page.locator('#mobile-menu').waitFor({state:'hidden'});assert.equal(await page.locator('#mobile-menu').count(),0);}
  }
 });
 await check('Reduced motion disables aircraft; transparency fallback is opaque',async()=>{
  await page.setViewportSize({width:1440,height:1000});await page.emulateMedia({reducedMotion:'reduce'});await home();assert.equal(await page.locator('.hero-aircraft').evaluate(el=>getComputedStyle(el).animationName),'none');assert.equal(await page.locator('.hero-aircraft').evaluate(el=>getComputedStyle(el).transform),'none');assert.equal(await page.locator('#hero-title').innerText(),'Astana.');
  const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-reduced-transparency',value:'reduce'}]});
  const panels=await page.locator('.site-header,.search-wrap').evaluateAll(es=>es.map(e=>({backdrop:getComputedStyle(e).backdropFilter,bg:getComputedStyle(e).backgroundColor})));assert(panels.every(p=>p.backdrop==='none'&&!p.bg.startsWith('rgba(')));await shot('reduced-transparency');
 });
 await check('Credits link, current city attributions, no image/asset errors or writes',async()=>{
  await page.goto(base+'/credits.html');await page.locator('h1').waitFor();assert.equal(await page.locator('html').getAttribute('lang'),'en');assert.match(await page.locator('body').innerText(),/Astana/);assert.match(await page.locator('body').innerText(),/Semey/);await page.setViewportSize({width:375,height:812});await noOverflow('credits');await shot('credits-375');
  assert.deepEqual(errors,[]);assert.deepEqual(failedAssets,[]);assert.equal(bookingPosts,0);
 });
 const result={passed:defects.length===0,checks,defects,viewports,animation,subscriptionRequests,bookingPosts,errors,failedAssets,limitations:['Chrome desktop/emulated mobile; physical phones and screen readers not checked.','Subscription POST mocked; no booking submitted.','Airplane uses a fixed image and CSS translation, not a changing 3D camera view.']};
 await fs.writeFile('shots/airport-qa-results.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));if(defects.length)process.exitCode=1;
}finally{await browser.close();}

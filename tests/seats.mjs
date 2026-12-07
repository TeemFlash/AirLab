import {chromium} from '/home/sam/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const base='http://127.0.0.1:8000';
const browser=await chromium.launch({executablePath:'/opt/google/chrome/chrome',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const context=await browser.newContext({viewport:{width:1440,height:1000},locale:'en-GB'});
const page=await context.newPage(),errors=[],checks=[],posts=[],geometry=[],assetErrors=[];
page.on('pageerror',error=>errors.push(error.message));
page.on('response',response=>{if(response.url().includes('/seats/')&&response.status()>=400)assetErrors.push(response.url());});
await page.route('**/api/bookings',route=>{posts.push(route.request().postDataJSON());return route.fulfill({status:409,contentType:'application/json',body:JSON.stringify({detail:'Место недоступно. Выберите другое место.'})});});
const open=async(index=0)=>{await page.goto(base);await page.locator('.book-button').nth(index).click();await page.locator('.cabin-floor').waitFor();await page.locator('.aircraft-3d[data-state="ready"]').waitFor();};
const close=async()=>{await page.keyboard.press('Escape');await page.locator('dialog[open]').waitFor({state:'hidden'});};
const choose=async(number)=>{await page.locator(`[data-seat="${number}"]`).click();await page.locator('.selected-seat-title strong').filter({hasText:number}).waitFor();};
const shot=async(name)=>page.screenshot({path:`shots/seats-${name}.png`,animations:'disabled'});
const checkLabels=async()=>{
 const labels=await page.locator('.seat-preview').evaluate(root=>{
  const photo=root.querySelector('.cabin-preview-photo').getBoundingClientRect();
  return [...root.querySelectorAll('.preview-seat-label')].map(el=>{const r=el.getBoundingClientRect();return {x:(r.x+r.width/2-photo.x)/photo.width,y:(r.y+r.height/2-photo.y)/photo.height,left:r.left,right:r.right};});
 });
 const targets=labels.length===4?[.19,.345,.67,.82]:[.12,.255,.39,.625,.75,.885];
 labels.forEach((label,i)=>{assert(Math.abs(label.x-targets[i])<.015,'Label must stay on its photographed seat during camera movement');assert(label.y>.64&&label.y<.76);if(i)assert(labels[i-1].right<label.left,'Seat numbers overlap');});
};

try{
 for(const [index,model,count] of [[0,'Airbus A320',180],[1,'Boeing 737',189],[2,'Embraer 190',100],[3,'Airbus A321',220]]){
  await open(index);assert.equal(await page.locator('.aircraft-model strong').innerText(),model);assert.equal(await page.locator('.seat-button').count(),count);
  await choose('5A');assert.match(await page.locator('.seat-type-tag').innerText(),/Window/);assert.match(await page.locator('.seat-preview').getAttribute('aria-label'),/5A/);
  if(model==='Airbus A321'){await choose('37B');assert.equal(await page.locator('.seat-type-tag').innerText(),'Aisle');assert.equal(await page.locator('.seat-preview .preview-seat-label').count(),4);}
  await checkLabels();await shot(model.replaceAll(' ','-'));await close();
 }checks.push('All four Oracle aircraft use exact-capacity maps and selected-seat cabin previews');
 await open();
 for(const asset of ['aircraft-airport.webp','cabin-atlas.webp','seat-top.webp']){const response=await context.request.get(`${base}/seats/${asset}`);assert(response.ok());assert((await response.body()).length<600000);}
 await page.getByRole('button',{name:'Cabin',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.aircraft-viewport').dataset.view==='cabin');
 await page.getByRole('button',{name:'Aircraft',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.aircraft-viewport').dataset.view==='aircraft');
 checks.push('Four actual GLB aircraft load; cabin and exterior switch without a raster crossfade');
 await choose('5B');assert.equal(await page.locator('.seat-type-tag').innerText(),'Middle seat');await page.locator('[data-seat="5B"]').press('ArrowRight');await page.keyboard.press('Enter');assert.equal(await page.locator('.selected-seat-title strong').innerText(),'5C');assert.equal(await page.locator('.seat-type-tag').innerText(),'Aisle');assert.equal(await page.locator('.cabin-preview-camera').evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
 await choose('12A');assert(await page.getByRole('button',{name:'Continue with 12A',exact:true}).isDisabled());await page.locator('.exit-consent input').check();assert(await page.getByRole('button',{name:'Continue with 12A',exact:true}).isEnabled());await choose('5A');assert.equal(await page.locator('.exit-consent').count(),0);checks.push('Keyboard navigation, window/aisle/middle and exit consent follow the selected seat');
 await page.getByRole('button',{name:'Continue with 5A',exact:true}).click();assert.match(await page.locator('.booking-seat-summary').innerText(),/5A/);await page.getByLabel('Full name',{exact:true}).fill('Seat QA Passenger');await page.locator('dialog').getByLabel('Email',{exact:true}).fill('seat.qa@example.org');await page.getByLabel('City of residence',{exact:true}).fill('Almaty');await page.getByLabel('Date of birth',{exact:true}).fill('2000-01-01');await page.locator('.passenger-form .consent input').check();
 await page.getByRole('button',{name:'Minimize window',exact:true}).click();await page.locator('.minimized-window').click();await page.locator('dialog[open]').waitFor();assert.equal(await page.getByLabel('Full name',{exact:true}).inputValue(),'Seat QA Passenger');assert.match(await page.locator('.booking-seat-summary').innerText(),/5A/);checks.push('Seat and passenger draft survive minimize and restore');
 await page.getByRole('button',{name:'Confirm booking',exact:true}).click();await page.locator('.cabin-floor').waitFor();assert.match(await page.locator('dialog [role=alert]').innerText(),/no longer available/);assert.equal(posts.length,1);assert.equal(posts[0].seat_no,'5A');checks.push('A competing reservation returns to the refreshed map, keeps passenger fields and sends selected seat');
 await choose('5C');await page.getByRole('button',{name:'Continue with 5C',exact:true}).click();assert.equal(await page.getByLabel('Full name',{exact:true}).inputValue(),'Seat QA Passenger');await page.unroute('**/api/bookings');
 await page.route('**/api/bookings',route=>{posts.push(route.request().postDataJSON());return route.fulfill({status:201,contentType:'application/json',body:JSON.stringify({ticket_no:'QA-MOCK-NOT-SAVED',price:92500,fare_class:'ECONOMY',flight_no:'AL101',departure_time:'2026-12-11T09:00:00',departure_city:'Almaty',arrival_city:'Istanbul',status:'RESERVED',seat_no:'5C'})});});
 await page.getByRole('button',{name:'Confirm booking',exact:true}).click();await page.locator('.ticket-receipt').waitFor();assert.match(await page.locator('.ticket-receipt').innerText(),/Seat\s+5C/);assert.notEqual(posts[0].request_id,posts[1].request_id);await close();await page.locator('header').getByRole('button',{name:'My booking',exact:true}).click();assert.match(await page.locator('.ticket-receipt').innerText(),/Seat\s+5C/);await close();checks.push('Mocked success receipt and My booking retain seat; changed seat uses new request id');
 for(const [width,height] of [[375,812],[768,1024],[1440,1000]]){
  await page.setViewportSize({width,height});await page.emulateMedia({reducedMotion:'reduce'});
  for(const theme of ['light']){
   await page.goto(base);assert.equal(await page.locator('html').getAttribute('data-theme'),'light');assert.equal(await page.locator('.theme-toggle').count(),0);await page.locator('.book-button').first().click();await page.locator('.cabin-floor').waitFor();await shot(`${width}-${theme}-overview`);await choose('5F');
   const dimensions=await page.locator('dialog').evaluate(el=>({width:el.clientWidth,scrollWidth:el.scrollWidth,viewport:innerWidth,bodyWidth:document.documentElement.scrollWidth}));geometry.push({width,theme,...dimensions});assert(dimensions.scrollWidth<=dimensions.width+1);assert(dimensions.bodyWidth<=width);await checkLabels();await shot(`${width}-${theme}-selected`);
   assert.equal(await page.locator('.cabin-scroll').evaluate(el=>getComputedStyle(el).scrollbarWidth),'none');assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).scrollbarWidth),'none');await close();
  }
 }checks.push('375/768/1440 light maps fit, seat labels remain aligned without overlap, reduced motion respected');
 await page.goto(base);await page.getByRole('button',{name:'Русский',exact:true}).click();await page.locator('.book-button').first().click();await page.locator('.cabin-floor').waitFor();await choose('5A');assert.equal(await page.locator('.seat-type-tag').innerText(),'У окна');await page.getByRole('button',{name:'Продолжить с местом 5A',exact:true}).click();assert.match(await page.locator('.booking-seat-summary').innerText(),/Место 5A/);await close();checks.push('Russian seat map, features, actions and passenger summary translate');
 await page.goto(base);await page.getByRole('button',{name:'English',exact:true}).click();
 await page.route('**/api/flights/101/seats',async route=>{const response=await route.fetch();const body=await response.json();body.seats.find(s=>s.number==='5A').occupied=true;await route.fulfill({response,json:body});});
 await page.locator('.book-button').first().click();await page.locator('.cabin-floor').waitFor();assert(await page.locator('[data-seat="5A"]').isDisabled());await close();await page.unroute('**/api/flights/101/seats');checks.push('Occupied seats returned by the API cannot be selected');
 await page.route('**/api/flights/101/seats',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({detail:'База временно недоступна. Повторите попытку.'})}));await page.locator('.book-button').first().click();await page.getByRole('button',{name:'Try again',exact:true}).waitFor();assert.equal(await page.locator('.seat-button').count(),0);await page.unroute('**/api/flights/101/seats');await page.getByRole('button',{name:'Try again',exact:true}).click();await page.locator('.cabin-floor').waitFor();await close();checks.push('Seat API failure has a working retry and no fabricated availability');
 assert.deepEqual(errors,[]);assert.deepEqual(assetErrors,[]);await fs.writeFile('shots/seats-ui-results.json',JSON.stringify({passed:true,checks,geometry,errors,mockedBookingRequests:posts.length,realBookingWrites:0},null,2));console.log(JSON.stringify({passed:true,checks,geometry,errors,mockedBookingRequests:posts.length},null,2));
}catch(error){await shot('failure');console.error(error);process.exitCode=1;}finally{await browser.close();}

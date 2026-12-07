import {chromium} from '/home/sam/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const browser = await chromium.launch({executablePath:'/opt/google/chrome/chrome',headless:true,args:['--no-sandbox']});
const checks=[], errors=[];
const page=await browser.newPage({viewport:{width:1440,height:900}});
page.on('pageerror',error=>errors.push(error.message));
let bookingPosts=0;
page.on('request',request=>{if(request.method()==='POST'&&request.url().endsWith('/api/bookings')) bookingPosts++;});
const count=async(selector,n)=>page.waitForFunction(([s,n])=>document.querySelectorAll(s).length===n,[selector,n]);
const selectTab=async(name)=>{await page.getByRole('tab',{name,exact:true}).click();await page.locator('#flights').evaluate(e=>e.scrollIntoView({behavior:'instant'}));await page.waitForTimeout(350);};
try {
 await page.goto('http://127.0.0.1:8000'); await count('.flight',12);
 const api=await (await page.request.get('http://127.0.0.1:8000/api/catalog')).json();
 const origins=[...new Set(api.routes.map(r=>String(r.departure_airport_id)))].sort();
 const shownOrigins=await page.getByLabel('Откуда',{exact:true}).locator('option').evaluateAll(options=>options.map(o=>o.value).filter(Boolean).sort());
 assert.deepEqual(shownOrigins,origins);checks.push('Default view shows 12 Oracle flights; departure options only contain existing routes');
 await page.getByLabel('Откуда',{exact:true}).selectOption('1');
 const reachable=api.routes.filter(r=>r.departure_airport_id===1).map(r=>String(r.arrival_airport_id)).sort();
 assert.deepEqual(await page.getByLabel('Куда',{exact:true}).locator('option').evaluateAll(options=>options.map(o=>o.value).filter(Boolean).sort()),reachable);
 await page.getByLabel('Куда',{exact:true}).selectOption('15');await page.getByLabel('Дата вылета',{exact:true}).selectOption({index:1});
 await page.getByRole('button',{name:'Найти рейсы',exact:true}).click();await count('.flight',1);assert.match(await page.locator('.flight').innerText(),/ALA[\s\S]*IST/);checks.push('ALA → IST plus an available date returns one flight');
 await page.getByRole('button',{name:'Сбросить фильтры',exact:false}).click();await count('.flight',12);
 for(const label of ['Откуда','Куда','Дата вылета']) assert.equal(await page.getByLabel(label,{exact:true}).inputValue(),'');
 checks.push('Reset clears route/date filters and restores 12 flights');
 await selectTab('Направления');await count('.destination-card',4);checks.push('Directions tab contains 4 real routes');
 await page.locator('.destination-card').first().click();await count('.flight',3);await page.getByRole('button',{name:'Сбросить фильтры',exact:false}).click();await count('.flight',12);checks.push('Direction card searches its three dated flights');
 await selectTab('Расписание');await count('.schedule-row',12);checks.push('Schedule contains all 12 flights');
 await selectTab('Горячие туры');await count('.tour-card',3);await page.screenshot({path:'shots/revision-tours.png'});
 const tourTitle=await page.locator('.tour-card h3').first().innerText();
 const tourHotel=await page.locator('.tour-card .hotel').first().innerText();
 const tourTotal=await page.locator('.tour-card .tour-price strong').first().innerText();
 await page.getByRole('button',{name:`Выбрать тур ${tourTitle}`,exact:true}).click();await page.locator('dialog[open]').waitFor();
 assert.equal((await page.locator('.hotel-summary b').innerText()).trim(),tourHotel.trim());
 assert.equal(await page.locator('.booking-summary strong').innerText(),tourTotal);
 await page.getByLabel('Имя и фамилия',{exact:true}).fill('Проверка сохранения формы');await page.waitForTimeout(350);await page.screenshot({path:'shots/revision-tour-dialog.png'});
 await page.getByRole('button',{name:'Свернуть окно',exact:true}).click();await page.locator('dialog[open]').waitFor({state:'hidden'});await page.locator('.minimized-window').click();await page.locator('dialog[open]').waitFor();await page.waitForTimeout(350);assert(await page.getByLabel('Имя и фамилия',{exact:true}).isVisible(),'Restored form must remain visible after animation');
 assert.equal(await page.getByLabel('Имя и фамилия',{exact:true}).inputValue(),'Проверка сохранения формы');checks.push('Tour dialog shows hotel and total; minimize/restore preserves entered passenger name');
 await page.keyboard.press('Escape');await page.locator('dialog[open]').waitFor({state:'hidden'});checks.push('Escape completes animated close');
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('.hero-aircraft').waitFor();await page.waitForFunction(()=>document.querySelector('.hero-aircraft')?.complete);
 await page.waitForTimeout(250);
 const early=await page.evaluate(()=>({plane:getComputedStyle(document.querySelector('.hero-aircraft')).transform,ocean:getComputedStyle(document.querySelector('.hero-ocean')).transform,animation:document.querySelector('.hero-aircraft').getAnimations()[0]?.currentTime}));
 await page.screenshot({path:'shots/revision-plane-early.png',animations:'allow'});await page.waitForTimeout(1800);
 const late=await page.evaluate(()=>({plane:getComputedStyle(document.querySelector('.hero-aircraft')).transform,ocean:getComputedStyle(document.querySelector('.hero-ocean')).transform}));
 await page.screenshot({path:'shots/revision-plane-settled.png'});assert.notEqual(early.plane,late.plane);assert.equal(early.ocean,late.ocean);assert.equal(late.ocean,'none');checks.push('Aircraft transforms during arrival while ocean has no transform');
 const viewports=[];
 for(const [width,height] of [[1440,900],[1024,768],[820,1180],[768,1024],[390,844],[320,740]]) {
  await page.setViewportSize({width,height});await page.goto('http://127.0.0.1:8000');await count('.flight',12);await page.waitForTimeout(1900);
  const dimensions=await page.evaluate(()=>({viewport:innerWidth,body:document.documentElement.scrollWidth}));assert(dimensions.body<=dimensions.viewport,`Horizontal overflow at ${width}`);viewports.push({width,height,...dimensions});
  await page.screenshot({path:`shots/revision-${width}.png`});
  if(width===390){await page.getByRole('button',{name:'Открыть меню',exact:true}).click();await page.waitForTimeout(350);assert(await page.getByRole('navigation',{name:'Мобильная навигация'}).isVisible(),'Mobile menu must remain visible after animation');await page.screenshot({path:'shots/revision-mobile-menu.png'});await page.getByRole('navigation',{name:'Мобильная навигация'}).getByRole('button',{name:'Горячие туры',exact:true}).click();await count('.tour-card',3);await page.locator('#mobile-menu').waitFor({state:'hidden'});checks.push('Mobile menu opens, switches to tours and closes');await page.getByRole('button',{name:/Выбрать тур/}).first().click();await page.locator('dialog[open]').waitFor();await page.waitForTimeout(350);await page.screenshot({path:'shots/revision-mobile-dialog.png'});await page.keyboard.press('Escape');await page.locator('dialog[open]').waitFor({state:'hidden'});}
 }
 await page.emulateMedia({reducedMotion:'reduce'});await page.reload();await count('.flight',12);assert.equal(await page.locator('.hero-aircraft').evaluate(e=>getComputedStyle(e).animationName),'none');checks.push('Reduced-motion preference disables aircraft arrival');
 assert.deepEqual(errors,[]);assert.equal(bookingPosts,0);checks.push('No page JavaScript errors and no booking submissions');
 await fs.writeFile('shots/revision-verification.json',JSON.stringify({passed:true,checks,viewports,aircraftAnimation:{early,late},bookingPosts,errors},null,2));console.log(JSON.stringify({passed:true,checks,viewports,bookingPosts,errors},null,2));
} catch(error){await page.screenshot({path:'shots/revision-failure.png'});await fs.writeFile('shots/revision-verification.json',JSON.stringify({passed:false,checks,errors,failure:String(error),bookingPosts},null,2));throw error;}
finally {await browser.close();}

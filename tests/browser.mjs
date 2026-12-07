import { chromium } from '/home/sam/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const browser=await chromium.launch({executablePath:'/opt/google/chrome/chrome',headless:true,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:1440,height:900}});
const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:8000');await page.getByRole('button',{name:'Найти рейсы',exact:true}).waitFor();await page.waitForFunction(()=>document.querySelectorAll('.flight').length===12);await page.waitForTimeout(1400);
 await page.screenshot({path:'shots/desktop.png'});
 for(const width of [1024,820,768,390,320]){
  await page.setViewportSize({width,height:width>600?1000:900});await page.waitForTimeout(100);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),`Overflow at ${width}`);
  await page.screenshot({path:`shots/width-${width}.png`});
 }
 await page.setViewportSize({width:1440,height:900});
 await page.getByLabel('Откуда',{exact:true}).selectOption('1');await page.getByLabel('Куда',{exact:true}).selectOption('15');
 await page.getByLabel('Дата вылета',{exact:true}).selectOption({index:1});
 await page.getByRole('button',{name:'Найти рейсы',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('.flight').length===1);
 await page.locator('.book-button').click();await page.getByLabel('Имя и фамилия',{exact:true}).fill('Учебный пассажир Temirlan');
 await page.getByLabel('Email',{exact:true}).fill(`airlab-ui-${Date.now()}@example.org`);await page.getByLabel('Город проживания',{exact:true}).fill('Алматы');await page.getByLabel('Дата рождения',{exact:true}).fill('2000-01-01');
 await page.locator('.consent input').check();await page.screenshot({path:'shots/booking-form.png'});
 const responsePromise=page.waitForResponse(r=>r.url().endsWith('/api/bookings')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Подтвердить бронь',exact:true}).click();const response=await responsePromise;assert.equal(response.status(),201);
 const receipt=await response.json();const posted=response.request().postDataJSON();const headers=await response.request().allHeaders();
 await page.getByText('Счастливого пути.',{exact:true}).waitFor();await page.screenshot({path:'shots/booking-success.png'});
 const retry=await context.request.post('http://127.0.0.1:8000/api/bookings',{data:posted,headers:{'X-CSRF-Token':headers['x-csrf-token']}});assert.equal(retry.status(),201);assert.equal((await retry.json()).ticket_no,receipt.ticket_no);
 await page.keyboard.press('Escape');await page.getByRole('button',{name:'Моя бронь',exact:true}).click();await page.getByText(receipt.ticket_no,{exact:true}).waitFor();await page.keyboard.press('Escape');
 await context.grantPermissions([]);await page.emulateMedia({reducedMotion:'reduce'});await page.reload();await page.waitForFunction(()=>document.querySelectorAll('.flight').length===12);
 assert.equal(await page.locator('.hero-aircraft').evaluate(e=>getComputedStyle(e).animationName),'none');
 assert.deepEqual(errors,[]);
 await fs.writeFile('shots/browser-verification.json',JSON.stringify({checks:['search Oracle','viewport overflow 1440/1024/820/768/390/320','booking form','committed Oracle reservation','idempotent HTTP retry','last booking','reduced motion','no JavaScript errors'],receipt},null,2));
 console.log('Browser checks passed. One educational booking committed:',receipt.ticket_no);
}finally{await browser.close()}

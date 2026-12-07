import {chromium} from '/home/sam/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const browser=await chromium.launch({executablePath:'/opt/google/chrome/chrome',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[],views=[];
page.on('pageerror',error=>errors.push(error.message));
await page.route('**/api/bookings',route=>route.abort());
try {
 for(const [index,code] of ['A320','B738','E190','A321'].entries()) {
  await page.goto('http://127.0.0.1:8000');
  assert.equal((await page.locator('header .brand').innerText()).trim(),'');
  assert.equal(await page.locator('header .brand svg').count(),1);
  await page.locator('.book-button').nth(index).click();
  await page.locator('.aircraft-3d[data-state="ready"]').waitFor();
  await page.locator('.aircraft-stage').scrollIntoViewIfNeeded();
  const canvas=page.locator('.aircraft-viewport canvas');
  await canvas.screenshot({path:`shots/attachments-${code}-front.png`});
  const box=await canvas.boundingBox();
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.46,{steps:5});await page.mouse.up();
  await page.getByRole('button',{name:'Zoom in',exact:true}).click();
  await canvas.screenshot({path:`shots/attachments-${code}-ground.png`});
  await page.getByRole('button',{name:'Reset view',exact:true}).click();
  for(let step=1;step<=3;step++) {
   await page.mouse.move(box.x+box.width*.5,box.y+box.height*.48);
   await page.mouse.down();
   await page.mouse.move(box.x+box.width*.5+box.height/4,box.y+box.height*.48,{steps:10});
   await page.mouse.up();
   await canvas.screenshot({path:`shots/attachments-${code}-orbit${step}.png`});
  }
  await page.getByRole('button',{name:'Airport',exact:true}).click();
  await canvas.screenshot({path:`shots/attachments-${code}-airport.png`});
  await page.getByRole('button',{name:'Reset view',exact:true}).click();
  await page.locator('[data-seat="5A"]').click();
  await page.locator('.aircraft-stage').scrollIntoViewIfNeeded();
  await page.locator('.aircraft-3d-marker').waitFor({state:'visible'});
  assert.equal(await page.locator('.aircraft-3d-marker').innerText(),'5A');
  await canvas.screenshot({path:`shots/attachments-${code}-cabin.png`});
  views.push({code,rendered:true,exteriorViews:4,airport:true,cabin:true});
 }
 assert.deepEqual(errors,[]);
 const result={views,errors,realBookingWrites:0};
 await fs.writeFile('shots/attachment-views-results.json',JSON.stringify(result,null,2));
 console.log(JSON.stringify(result,null,2));
} finally {await browser.close();}

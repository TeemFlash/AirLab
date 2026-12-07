import {chromium} from '/home/sam/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
// This check intentionally creates one educational booking; opt in on every run.
assert(process.argv.includes('--commit'), 'Use --commit to create one educational tour booking.');
const browser=await chromium.launch({executablePath:'/opt/google/chrome/chrome',headless:true,args:['--no-sandbox']});
try {
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  const page=await context.newPage();
  await page.goto('http://127.0.0.1:8000');
  await page.getByRole('tab',{name:'Горячие туры'}).click();
  await page.locator('.tour-card').first().getByRole('button').click();
  await page.getByLabel('Имя и фамилия',{exact:true}).fill('Тестовый пассажир Тура');
  await page.getByLabel('Email',{exact:true}).fill(`tour-ui-${Date.now()}@example.org`);
  await page.getByLabel('Город проживания',{exact:true}).fill('Алматы');
  await page.getByLabel('Дата рождения',{exact:true}).fill('2000-01-01');
  await page.locator('.consent input').check();
  const pending=page.waitForResponse(r=>r.url().endsWith('/api/bookings')&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Подтвердить бронь'}).click();
  const response=await pending;
  assert.equal(response.status(),201);
  const receipt=await response.json();
  assert(receipt.tour_id&&receipt.hotel_name&&receipt.price>receipt.flight_price);
  await page.getByText(receipt.ticket_no,{exact:true}).waitFor();
  const headers=await response.request().allHeaders();
  const retry=await context.request.post('http://127.0.0.1:8000/api/bookings',{data:response.request().postDataJSON(),headers:{'X-CSRF-Token':headers['x-csrf-token']}});
  assert.equal(retry.status(),201);
  assert.equal((await retry.json()).ticket_no,receipt.ticket_no);
  await page.screenshot({path:'shots/revision-tour-confirmed.png'});
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('dialog').open);
  await page.locator('header').getByRole('button',{name:'Моя бронь'}).click();
  await page.getByText(receipt.ticket_no,{exact:true}).waitFor();
  await fs.writeFile('shots/revision-tour-booking.json',JSON.stringify({passed:true,committed:true,idempotentRetry:true,lastBooking:true,receipt},null,2));
  console.log('Tour booked and idempotency verified:',receipt.ticket_no);
} finally {await browser.close();}

import {chromium} from '/home/sam/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:'/opt/google/chrome/chrome',headless:true,args:['--no-sandbox']});
try{const page=await browser.newPage();for(const [width,height] of [[1440,900],[1024,768],[820,1180],[768,1024],[390,844],[320,740]]){
 await page.setViewportSize({width,height});await page.goto('http://127.0.0.1:8000');await page.waitForFunction(()=>document.querySelectorAll('.flight').length===12);await page.waitForTimeout(1300);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Overflow ${width}`);
 await page.screenshot({path:`shots/final-${width}.png`});
 if(width===390){await page.locator('.book-button').first().click();await page.screenshot({path:'shots/final-mobile-form.png'});await page.keyboard.press('Escape')}
}console.log('Visual checks complete at 6 widths, no horizontal overflow. No new bookings.');}finally{await browser.close()}
